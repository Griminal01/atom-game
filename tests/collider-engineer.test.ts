import { describe, expect, it } from 'vitest';
import { collapse, levelScientist, placeComponent, recruitScientist, upgradeAll, upgradeComponent } from '../src/core/actions';
import { adviseParts, runRate, sandbox } from '../src/core/advisor';
import { step } from '../src/core/auto';
import { applySuggestion, optimise, rebuildPlan, rebuildStep, recordBlueprint, setRebuild, survey } from '../src/core/engineer';
import { colliderStats, computeMods, placeCost, placeCostAt, placeMaxLevel, upgradeCost } from '../src/core/rules';
import { deserialize, serialize } from '../src/core/save';
import { newGame, type GameState } from '../src/core/state';
import { IP_SLOT } from '../src/data/components';

/** A state that can collapse right now, with the Collaboration open. */
function ready(): GameState {
  const s = newGame(0);
  s.discovered.push('He', 'C', 'N', 'O', 'Ne');
  s.runEnergy = 1e30;
  s.collapses = 3;
  return s;
}

/** A ring worth remembering: dipoles and RF around the starters, a detector at the IP, cryo. */
function buildRing(s: GameState): void {
  s.energy = 1e40;
  placeComponent(s, IP_SLOT, 'detector');
  placeComponent(s, 2, 'dipole');
  placeComponent(s, 4, 'quad');
  placeComponent(s, 6, 'cryo');
  placeComponent(s, 8, 'rf');
  for (const i of [2, 3, 8, 9]) upgradeComponent(s, i, 10);
}

describe('placing at a level', () => {
  it('Lv 10 costs the part plus nine single upgrades, and places a Lv 10 part', () => {
    const s = newGame(0);
    s.energy = 1e30;
    const m = computeMods(s);
    const a = structuredClone(s);
    let paid = placeCost(a, 'quad', m, 0);
    placeComponent(a, 5, 'quad');
    for (let k = 0; k < 9; k++) { paid += upgradeCost(a, 5, m); upgradeComponent(a, 5); }
    expect(placeCostAt(s, 'quad', m, 0, 10)).toBeCloseTo(paid, -Math.floor(Math.log10(paid)) + 9);
    s.energy = paid * 3;
    const e0 = s.energy;
    expect(placeComponent(s, 5, 'quad', 10)).toBe(10);
    expect(s.slots[5]).toMatchObject({ t: 'quad', l: 10 });
    expect(e0 - s.energy).toBeCloseTo(paid, -Math.floor(Math.log10(paid)) + 9);
  });

  it('MAX places the highest level the energy pays for', () => {
    const s = newGame(0);
    const m = computeMods(s);
    s.energy = placeCostAt(s, 'dipole', m, 0, 17) * 1.0001;
    expect(placeMaxLevel(s, 'dipole', m, 0)).toBe(17);
    expect(placeComponent(s, 1, 'dipole', 0)).toBe(17);
    expect(s.energy).toBeGreaterThanOrEqual(0);
    // too poor for even one: nothing happens
    s.energy = 0;
    expect(placeComponent(s, 2, 'dipole', 0)).toBe(0);
    expect(s.slots[2]).toBeNull();
  });

  it('×1 still places a Lv 1 part (what the balance bot does)', () => {
    const s = newGame(0);
    s.energy = 1e30;
    expect(placeComponent(s, 1, 'rf')).toBe(1);
    expect(s.slots[1]!.l).toBe(1);
  });
});

describe('John Adams, the engineer', () => {
  it('joins with neon, trains to Lv 3 and no further', () => {
    const s = ready();
    s.quarks = 100;
    s.data = 1e9;
    expect(recruitScientist(s, 'adams')).toBe(true);
    expect(levelScientist(s, 'adams')).toBe(true);
    expect(levelScientist(s, 'adams')).toBe(true);
    expect(s.scientists.adams).toBe(3);
    expect(levelScientist(s, 'adams')).toBe(false);
    expect(computeMods(s).engineer).toBe(3);
  });

  it('a collapse leaves a blueprint of the ring', () => {
    const s = ready();
    buildRing(s);
    const before = s.slots.map((x) => x?.t ?? null);
    collapse(s);
    expect(s.blueprint!.map((x) => x?.t ?? null)).toEqual(before);
    expect(s.blueprint![3]!.l).toBeGreaterThan(10);
    expect(s.rebuild).toBe(false); // no engineer: nothing starts on its own
  });

  it('rebuilds the blueprint as energy comes in, at full price', () => {
    const s = ready();
    s.scientists.adams = 1;
    buildRing(s);
    collapse(s);
    expect(rebuildPlan(s).missing.length).toBeGreaterThan(0);
    expect(setRebuild(s, true)).toBe(true);
    const m = computeMods(s);
    s.energy = 1e13;
    const e0 = s.energy;
    let placed = 0;
    for (let k = 0; k < 10 && s.rebuild; k++) placed += rebuildStep(s, m);
    expect(s.rebuild).toBe(false);
    expect(rebuildPlan(s).missing).toEqual([]);
    expect(s.slots.map((x) => x?.t ?? null)).toEqual(s.blueprint!.map((x) => x?.t ?? null));
    expect(placed).toBe(5); // the starting dipole and RF cavity were moved, not bought
    expect(s.energy).toBeLessThan(e0);
  });

  it('spends at most half the energy on one part', () => {
    const s = ready();
    s.scientists.adams = 1;
    buildRing(s);
    collapse(s);
    setRebuild(s, true);
    s.energy = 0;
    expect(rebuildStep(s, computeMods(s))).toBe(0);
    expect(s.rebuild).toBe(true); // still waiting for energy
  });

  it('at Lv 2 starts rebuilding on its own after a collapse, unless switched off', () => {
    const s = ready();
    s.scientists.adams = 2;
    buildRing(s);
    collapse(s);
    expect(s.rebuild).toBe(true);
    // the automation pass does the work
    s.energy = 1e40;
    for (let k = 0; k < 20 && s.rebuild; k++) step(s, 1);
    expect(rebuildPlan(s).missing).toEqual([]);

    const o = ready();
    o.scientists.adams = 2;
    o.settings.autoRebuild = false;
    buildRing(o);
    collapse(o);
    expect(o.rebuild).toBe(false);
  });

  it('the survey moves a detector to the interaction point, and the move is free', () => {
    const s = newGame(0);
    s.scientists.adams = 1;
    s.energy = 1e30;
    placeComponent(s, 6, 'detector');
    const g = survey(s)!;
    expect(g).toBeTruthy();
    expect(g.t).toBe('detector');
    expect(g.to).toBe(IP_SLOT);
    expect(g.d1).toBeGreaterThan(g.d0 * 1.5); // the IP doubles a detector's Data
    const e = s.energy;
    expect(applySuggestion(s, g)).toBe(true);
    expect(s.slots[IP_SLOT]!.t).toBe('detector');
    expect(s.energy).toBe(e);
    // nothing left worth doing
    expect(survey(s)).toBeNull();
  });

  it('finds the best swap a full search over every pair finds', () => {
    const s = newGame(0);
    s.energy = 1e40;
    s.rings = 2;
    s.channels.pp = 30;
    s.channels.source = 5;
    // a player's two-ring layout (Booster then Synchrotron, from the top), where a quick
    // shortlist by beam once hid the best swap
    const T = { d: 'detector', c: 'cryo', D: 'dipole', q: 'quad', r: 'rf' } as const;
    const ring = [...'dcDqDrrrDqDc'].map((k) => ({ t: T[k as keyof typeof T], l: 150, q: 0 }));
    const lv = [210, 210, 140, 220, 140, 220, 220, 210, 210, 210, 220, 220, 140, 220, 140, 210];
    const synch = [...'dDqDqDrrrrrDqDqD'].map((k, n) => ({ t: T[k as keyof typeof T], l: lv[n], q: 0 }));
    s.slots = [...ring, ...synch];
    const m = computeMods(s);
    const c0 = colliderStats(s, m);
    const rate = (x: GameState) => ({ e: runRate(sandbox(x), undefined).e, d: colliderStats(x, m).dataRate });
    const b0 = rate(s);
    let best = 0;
    for (let i = 0; i < 28; i++) for (let j = i + 1; j < 28; j++) {
      const a = s.slots[i], b = s.slots[j];
      if (!a && !b) continue;
      const x = sandbox(s); x.slots[i] = b; x.slots[j] = a;
      const c = colliderStats(x, m);
      if (c.ratio > 1 && c.ratio > c0.ratio) continue;
      const r = rate(x);
      best = Math.max(best, Math.log(r.e / b0.e) + 0.5 * Math.log(r.d / b0.d));
    }
    const g = survey(s)!;
    expect(best).toBeGreaterThan(0.005);
    expect(g.score).toBeCloseTo(best, 6);
  });

  it('a stale suggestion is refused', () => {
    const s = newGame(0);
    s.energy = 1e30;
    placeComponent(s, 6, 'detector');
    const g = survey(s)!;
    placeComponent(s, IP_SLOT, 'quad');
    expect(applySuggestion(s, g)).toBe(false);
  });

  it('Optimise (Lv 3) applies moves until none helps', () => {
    const s = newGame(0);
    s.energy = 1e30;
    placeComponent(s, 6, 'detector');
    s.scientists.adams = 2;
    expect(optimise(s)).toBe(0); // needs Lv 3
    s.scientists.adams = 3;
    expect(optimise(s)).toBeGreaterThan(0);
    expect(s.slots[IP_SLOT]!.t).toBe('detector');
    expect(survey(s)).toBeNull();
  });

  it('a saved blueprint survives a save round trip; junk entries are dropped', () => {
    const s = newGame(0);
    s.energy = 1e30;
    placeComponent(s, 5, 'cryo');
    recordBlueprint(s);
    s.rebuild = true;
    const back = deserialize(serialize(s))!;
    expect(back.blueprint![5]).toEqual({ t: 'cryo', l: 1 });
    expect(back.rebuild).toBe(true);
    const raw = JSON.parse(JSON.stringify(s));
    raw.blueprint[7] = { t: 'laser', l: 3 };
    raw.blueprint[8] = { t: 'rf', l: NaN };
    const mig = deserialize(serialize(raw))!;
    expect(mig.blueprint![7]).toBeNull();
    expect(mig.blueprint![8]).toBeNull();
    expect(mig.blueprint![5]).toEqual({ t: 'cryo', l: 1 });
  });
});

describe('collider part advisor', () => {
  it('finds a part whose next levels pay back, and none for a detector', () => {
    const s = newGame(0);
    s.energy = 1e30;
    s.channels.pp = 20;
    placeComponent(s, IP_SLOT, 'detector');
    const a = adviseParts(s, 10);
    expect(a.per[IP_SLOT].payback).toBe(Infinity);
    expect(a.per[IP_SLOT].data).toBeGreaterThan(0);
    for (const p of Object.values(a.per)) expect(p.n).toBe(10);
    if (a.best !== undefined) expect(a.per[a.best].payback).toBeLessThan(Infinity);
  });

  it('Upgrade all ×10 levels every affordable part and holds the ring under its cooling', () => {
    const s = newGame(0);
    s.energy = 1e30;
    placeComponent(s, 5, 'cryo', 10);
    placeComponent(s, IP_SLOT, 'detector');
    const lv = s.slots.map((x) => x?.l ?? 0);
    const n = upgradeAll(s, 10);
    expect(n).toBeGreaterThan(0);
    const m = computeMods(s);
    expect(colliderStats(s, m).ratio).toBeLessThanOrEqual(1.0001);
    s.slots.forEach((x, i) => { if (x) expect([lv[i], lv[i] + 10]).toContain(x.l); });
  });

  it('Upgrade all MAX spreads the energy across parts', () => {
    const s = newGame(0);
    s.energy = 1e30;
    placeComponent(s, 5, 'cryo', 10);
    for (let k = 0; k < 3; k++) upgradeComponent(s, 5, 10);
    const m = computeMods(s);
    s.energy = upgradeCost(s, 3, m, 20) * 3;
    upgradeAll(s, 0);
    // both starters got levels: neither soaked up the lot
    expect(s.slots[3]!.l).toBeGreaterThan(4);
    expect(s.slots[9]!.l).toBeGreaterThan(4);
  });
});
