import { describe, expect, it } from 'vitest';
import { buyAllResearch, buyRefinement, collapse, publishPaper } from '../src/core/actions';
import { automate, step } from '../src/core/auto';
import { buyAllPreview, colliderStats, computeMods, paperCost, refineCost, researchFrontier } from '../src/core/rules';
import { newGame } from '../src/core/state';
import { PAPER_ENERGY, REFINEMENTS, REFINE_UNLOCK } from '../src/data/refinements';
import { BRANCHES, RESEARCH, RESEARCH_BY_ID } from '../src/data/research';

describe('research tree integrity', () => {
  it('is big: at least 60 nodes across every branch', () => {
    expect(RESEARCH.length).toBeGreaterThanOrEqual(60);
    for (const b of BRANCHES) expect(RESEARCH.filter((r) => r.branch === b.id).length, b.id).toBeGreaterThanOrEqual(7);
  });

  it('has unique ids and no two nodes on the same spot in a branch', () => {
    expect(new Set(RESEARCH.map((r) => r.id)).size).toBe(RESEARCH.length);
    const spots = RESEARCH.map((r) => `${r.branch}:${r.x},${r.y}`);
    expect(new Set(spots).size).toBe(spots.length);
    for (const r of RESEARCH) expect(r.x >= 0 && r.x <= 2, r.id).toBe(true);
  });

  it('every requirement exists and every node is reachable (no cycles)', () => {
    for (const r of RESEARCH) for (const q of r.req) expect(RESEARCH_BY_ID[q], `${r.id} needs ${q}`).toBeDefined();
    const owned = new Set<string>();
    for (let pass = 0; pass < RESEARCH.length; pass++) {
      for (const r of RESEARCH) if (r.req.every((q) => owned.has(q))) owned.add(r.id);
    }
    expect(owned.size).toBe(RESEARCH.length);
  });

  it('same-branch parents sit above their children', () => {
    for (const r of RESEARCH) for (const q of r.req) {
      const p = RESEARCH_BY_ID[q];
      if (p.branch === r.branch) expect(p.y, `${q} → ${r.id}`).toBeLessThan(r.y);
    }
  });
});

describe('data sinks', () => {
  it('buy-all buys cheapest-first including newly opened nodes, matching the preview', () => {
    const s = newGame(0);
    s.data = 5000;
    const pre = buyAllPreview(s);
    const got = buyAllResearch(s);
    expect(got.length).toBe(pre.count);
    expect(got.length).toBeGreaterThan(4);
    expect(s.data).toBeCloseTo(5000 - pre.cost);
    expect(got).toContain('cloud');
    expect(got.indexOf('cloud')).toBeLessThan(got.indexOf('bubble')); // parent before child
    expect(researchFrontier(s).every((r) => r.cost > s.data)).toBe(true);
  });

  it('refinements need the tree under way, then level up and stack', () => {
    const s = newGame(0);
    s.data = 1e9;
    s.research = RESEARCH.slice(0, REFINE_UNLOCK).map((r) => r.id);
    expect(buyRefinement(s, 'rates')).toBe(0); // not yet on the Star Ladder
    s.collapses = 4;
    s.research = RESEARCH.slice(0, REFINE_UNLOCK - 1).map((r) => r.id);
    expect(buyRefinement(s, 'rates')).toBe(0); // the tree is not far enough along
    s.research = RESEARCH.slice(0, REFINE_UNLOCK).map((r) => r.id);
    const before = computeMods(s).allRate;
    const c1 = refineCost(s, 'rates');
    expect(buyRefinement(s, 'rates', 1)).toBe(1);
    expect(refineCost(s, 'rates')).toBeGreaterThan(c1);
    expect(computeMods(s).allRate).toBeCloseTo(before * 1.02);
    const n = buyRefinement(s, 'calib', 0);
    expect(n).toBeGreaterThan(5);
    expect(s.data).toBeLessThan(refineCost(s, 'calib'));
    for (const r of REFINEMENTS) expect(r.growth).toBeGreaterThan(1.3);
  });

  it('papers give a quark and a permanent bonus that survives collapse', () => {
    const s = newGame(0);
    s.data = paperCost(0) + paperCost(1) + 1; // +1: floating-point slack
    expect(publishPaper(s)).toBeNull(); // papers come with the Star Ladder
    s.collapses = 4;
    expect(publishPaper(s)).toBeTruthy();
    expect(publishPaper(s)).toBeTruthy();
    expect(publishPaper(s)).toBeNull();
    expect(s.papers).toBe(2);
    expect(s.quarks).toBe(2);
    expect(computeMods(s).energy).toBeCloseTo(PAPER_ENERGY ** 2);
    s.discovered.push('O');
    s.runEnergy = 1e30;
    s.refine = { rates: 3 };
    collapse(s);
    expect(s.papers).toBe(2);
    expect(s.refine).toEqual({});
  });
});

describe('automation', () => {
  it('does nothing until researched, then respects its switch', () => {
    const s = newGame(0);
    s.energy = 1e12;
    s.channels.pd = 1;
    s.made.D = 1;
    expect(automate(s, computeMods(s)).bought).toBe(0);
    s.research.push('logbook', 'plc');
    s.settings.autoBuy = false;
    expect(automate(s, computeMods(s)).bought).toBe(0);
    s.settings.autoBuy = true;
    const r = automate(s, computeMods(s));
    expect(r.bought).toBeGreaterThan(0);
    expect(s.energy).toBeGreaterThan(1e12 * 0.69); // keeps the reserve
    expect(s.channels.he3).toBe(0); // never builds a reaction the player hasn't
  });

  it('PID autotune upgrades without overheating', () => {
    const s = newGame(0);
    s.research.push('logbook', 'plc', 'pid');
    s.energy = 1e30;
    for (let i = 0; i < 30; i++) automate(s, computeMods(s));
    const m = computeMods(s);
    expect(colliderStats(s, m).ratio).toBeLessThanOrEqual(1);
    expect(s.slots.some((sl) => sl && sl.l > 2)).toBe(true);
  });

  it('Resonance Lock-in catches a missed Hoyle window', () => {
    const s = newGame(0);
    s.research.push('lockin');
    s.hoylePending = s.time + 0.05;
    const c0 = s.stocks.c12;
    step(s, 0.1);
    expect(s.hoylePending).toBe(0);
    expect(s.stocks.c12).toBeGreaterThan(c0);
  });
});

describe('Research all: preview matches what buying gets', () => {
  it('after buying everything, nothing is left counted as affordable (Star Ladder gates respected)', () => {
    const s = newGame(0);
    s.data = 1e300;
    expect(RESEARCH.some((r) => r.gate)).toBe(true);
    const preview = buyAllPreview(s);
    const got = buyAllResearch(s);
    expect(got.length).toBe(preview.count);
    expect(buyAllPreview(s).count).toBe(0);
    expect(got.length).toBeLessThan(RESEARCH.length); // gated branches stay locked on a fresh save
  });

  it('Grant Freeze: buying all stops at once instead of looping forever', () => {
    const s = newGame(0);
    s.data = 1e300;
    s.lab = { kind: 'exp', id: 'frozen', main: newGame(0) } as never;
    expect(buyAllPreview(s).count).toBe(0);
    expect(buyAllResearch(s)).toEqual([]);
  });
});
