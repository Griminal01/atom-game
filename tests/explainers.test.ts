import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXPLAINERS, knownExplainers, markExplained, pendingExplainers } from '../src/core/explainers';
import { startExperiment, EXPERIMENTS, experimentOpen } from '../src/core/experiments';
import { deserialize, migrate, serialize } from '../src/core/save';
import { newGame, type GameState } from '../src/core/state';
import { TUT_DONE, TUT_STEPS } from '../src/core/tutorial';

function load(f: string): GameState {
  const raw = readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8').trim();
  return raw.startsWith('{') ? migrate(JSON.parse(raw)) : deserialize(raw)!;
}
const ids = (s: GameState) => pendingExplainers(s).map((e) => e.id);

describe('How it works guides', () => {
  it('every guide has a title, blurb and 1 to 4 beats', () => {
    expect(new Set(EXPLAINERS.map((e) => e.id)).size).toBe(EXPLAINERS.length);
    for (const e of EXPLAINERS) {
      expect(e.title.length).toBeGreaterThan(3);
      expect(e.blurb.length).toBeGreaterThan(3);
      expect(e.beats.length).toBeGreaterThanOrEqual(1);
      expect(e.beats.length).toBeLessThanOrEqual(4);
    }
  });

  it('a new game shows none until the guided start reaches the ring', () => {
    const s = newGame(0);
    expect(ids(s)).toEqual([]);
    s.tut = TUT_STEPS.findIndex((t) => t.id === 'ring');
    expect(ids(s)).toEqual(['barrier']);
    markExplained(s, ['barrier']);
    expect(ids(s)).toEqual([]);
    s.tut = TUT_DONE;
    expect(ids(s)).toEqual(['rhythm']);
  });

  it('turn up one stage at a time through a real game', () => {
    const carbon = ids(load('carbon.txt'));
    expect(carbon).toContain('hoyle');
    expect(carbon).not.toContain('sprocess');
    const chart = ids(load('chart.txt'));
    for (const id of ['ironwall', 'sprocess', 'steering', 'spallation']) expect(chart).toContain(id);
    expect(chart).not.toContain('collapse'); // only before the first collapse
  });

  it('are remembered through collapse and saves, and recorded on the main run from an experiment', () => {
    const s = load('chart.txt');
    markExplained(s, ['barrier', 'hoyle']);
    const back = deserialize(serialize(s))!;
    expect(knownExplainers(back).map((e) => e.id)).toEqual(['barrier', 'hoyle']);
    const exp = EXPERIMENTS.find((e) => experimentOpen(s, e.id))!;
    const lab = startExperiment(s, exp.id)!;
    expect(knownExplainers(lab).map((e) => e.id)).toEqual(['barrier', 'hoyle']);
    markExplained(lab, ['cno']);
    expect(lab.lab!.main.explained).toContain('cno');
  });

  it('a save from before guides loads with none seen', () => {
    const s = load('chart.txt');
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.explained;
    expect(migrate(raw).explained).toEqual([]);
  });
});
