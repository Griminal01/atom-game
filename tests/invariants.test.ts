/**
 * Invariant fuzz over real saves from every stage: play, go offline, collapse, run an
 * experiment and round-trip the save, and after each step check the whole state stays
 * sane: every number finite, energy and stocks never negative, nothing lost on save.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buyChannel, collapse } from '../src/core/actions';
import { step } from '../src/core/auto';
import { EXPERIMENTS, endLab, startExperiment, experimentOpen } from '../src/core/experiments';
import { ALL_CHANNEL_IDS, canCollapse } from '../src/core/rules';
import { applyOffline, deserialize, migrate, serialize } from '../src/core/save';
import { sealHot } from '../src/core/sprocess';
import type { GameState } from '../src/core/state';
import { STATIONS } from '../src/data/nuclides';

const FIX = ['carbon.txt', 'collapsed.txt', 'phase2.txt', 'fe4h.txt', 'chart.txt', 'c96.json'];

function load(f: string): GameState {
  const raw = readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8').trim();
  const s = raw.startsWith('{') ? migrate(JSON.parse(raw)) : deserialize(raw);
  if (!s) throw new Error(`fixture ${f} did not load`);
  return s;
}

/** Every number anywhere in the state, with its path. */
function numbers(x: unknown, path = 's', out: [string, number][] = []): [string, number][] {
  if (typeof x === 'number') out.push([path, x]);
  else if (Array.isArray(x)) x.forEach((v, i) => numbers(v, `${path}[${i}]`, out));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) numbers(v, `${path}.${k}`, out);
  return out;
}

function sane(s: GameState, when: string): void {
  // expDone holds a best time; Infinity is never stored, so every number must be finite
  const bad = numbers(s).filter(([, v]) => !Number.isFinite(v));
  expect(bad, `${when}: non-finite numbers`).toEqual([]);
  expect(s.energy, `${when}: energy`).toBeGreaterThanOrEqual(0);
  const neg = Object.entries(s.stocks).filter(([, v]) => v < -1e-6 * Math.max(1, Math.abs(v)));
  expect(neg, `${when}: negative stocks`).toEqual([]);
  expect(s.spro.x.every((v) => v >= -1e-6) && s.spro.w.every((v) => v >= -1e-6), `${when}: negative nuclei`).toBe(true);
  expect(s.metal, `${when}: metal`).toBeGreaterThanOrEqual(0);
  for (const v of Object.values(s.hot)) expect(v, `${when}: hot`).toBeGreaterThan(0);
}

function play(s: GameState, seconds: number, dt = 0.1): void {
  for (let t = 0; t < seconds; t += dt) step(s, dt);
}

/** Spend like a player: a level on everything affordable, then seal what's parked. */
function spend(s: GameState): void {
  for (const id of ALL_CHANNEL_IDS) for (let k = 0; k < 5; k++) if (!buyChannel(s, id)) break;
  for (const st of STATIONS) if (st.branch) sealHot(s, st.sym);
}

describe('state invariants across real saves', () => {
  for (const f of FIX) {
    it(`${f}: play, offline, collapse, experiment and save round-trip stay sane`, () => {
      const s = load(f);
      sane(s, 'loaded');
      play(s, 30);
      spend(s);
      play(s, 30);
      sane(s, 'played');

      // eight hours away, in big offline steps
      s.lastSeen = Date.now() - 8 * 3600e3;
      applyOffline(s);
      sane(s, 'offline');

      // the save must come back exactly
      const back = deserialize(serialize(s))!;
      expect(back.energy).toBeCloseTo(s.energy, -Math.floor(Math.log10(Math.max(1, s.energy))) + 6);
      expect(back.discovered).toEqual(s.discovered);
      expect(back.spro).toEqual(s.spro);
      expect(back.hot).toEqual(s.hot);
      expect(back.metal).toBe(s.metal);
      sane(back, 'round-trip');

      if (canCollapse(s)) {
        const found = s.discovered.length;
        expect(collapse(s)).toBeGreaterThan(0);
        expect(s.discovered.length).toBe(found);
        sane(s, 'collapsed');
        play(s, 20);
        sane(s, 'after collapse');
      }

      const lab = EXPERIMENTS.filter((e) => experimentOpen(s, e.id)).map((e) => startExperiment(s, e.id)).find((x) => x);
      if (lab) {
        play(lab, 20);
        spend(lab);
        play(lab, 20);
        sane(lab, 'in experiment');
        const out = endLab(lab)!;
        sane(out.main, 'after experiment');
      }
    });
  }

  it('a save carrying NaN or Infinity loads clean', () => {
    const s = load('chart.txt');
    const raw = JSON.parse(JSON.stringify(s, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)));
    raw.energy = 'NaN';
    raw.metal = null;
    raw.stocks.H = 'Infinity';
    raw.made.Sr = -5;
    raw.hot = { Tc99: 'NaN', Pm147: 0, Kr85: 2 };
    raw.bmade = { Fe: 'NaN' };
    raw.channels.pp = 'NaN';
    const m = migrate(raw);
    sane(m, 'migrated');
    expect(m.hot).toEqual({ Kr85: 2 });
    expect(m.made.Sr).toBeUndefined();
    expect(m.made.Fe).toBe(s.made.Fe);
    expect(Number.isFinite(m.channels.pp)).toBe(true);
  });

  it('Hot Cell seals decay, survive offline, the save and an experiment', () => {
    const s = load('chart.txt');
    s.ironAt = s.collapses - 2; // the Hot Cell rung is open
    for (let k = 0; k < 40 && !Object.keys(s.hot).length; k++) {
      play(s, 60, 0.5);
      spend(s);
    }
    expect(Object.keys(s.hot).length, 'something was sealed').toBeGreaterThan(0);
    sane(s, 'sealed');
    s.lastSeen = Date.now() - 8 * 3600e3;
    applyOffline(s);
    sane(s, 'sealed offline');
    expect(deserialize(serialize(s))!.hot).toEqual(s.hot);
  });
});
