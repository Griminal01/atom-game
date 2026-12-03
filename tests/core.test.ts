import { describe, expect, it } from 'vitest';
import { buyChannel, collapse, moveComponent, placeComponent, resolveHoyle, tapBunch } from '../src/core/actions';
import { fmtEnergy, fmtNum, fmtTime } from '../src/core/format';
import {
  canCollapse, channelCapacity, channelCost, colliderStats, computeMods, milestoneMult, stardustGain,
} from '../src/core/rules';
import { applyOffline, deserialize, serialize } from '../src/core/save';
import { tick } from '../src/core/sim';
import { newGame } from '../src/core/state';
import { CHANNEL_BY_ID, coulombBarrier } from '../src/data/channels';
import { ELEMENTS } from '../src/data/elements';

describe('format', () => {
  it('uses SI prefixes for energy', () => {
    expect(fmtEnergy(1.442e6)).toBe('1.44 MeV');
    expect(fmtEnergy(25e3)).toBe('25.0 keV');
    expect(fmtEnergy(999.7e9)).toBe('1.00 TeV');
    expect(fmtEnergy(3e30)).toBe('3.00 QeV');
    expect(fmtEnergy(4.2e40)).toBe('4.20e40 eV');
  });
  it('formats counts and time', () => {
    expect(fmtNum(999)).toBe('999');
    expect(fmtNum(1500)).toBe('1.50K');
    expect(fmtTime(3725)).toBe('1h 02m');
  });
});

describe('data', () => {
  it('has all 118 elements in a valid grid', () => {
    expect(ELEMENTS).toHaveLength(118);
    expect(ELEMENTS[117].sym).toBe('Og');
    const pos = new Set(ELEMENTS.map((e) => `${e.col},${e.row}`));
    expect(pos.size).toBe(118);
    expect(ELEMENTS.find((e) => e.sym === 'Fe')).toMatchObject({ col: 8, row: 4 });
    expect(ELEMENTS.find((e) => e.sym === 'La')).toMatchObject({ col: 3, row: 9 });
    expect(ELEMENTS.find((e) => e.sym === 'Hf')).toMatchObject({ col: 4, row: 6 });
    expect(ELEMENTS.find((e) => e.sym === 'Rn')).toMatchObject({ col: 18, row: 6 });
    expect(ELEMENTS.find((e) => e.sym === 'Og')).toMatchObject({ col: 18, row: 7 });
    expect(ELEMENTS.find((e) => e.sym === 'Lr')).toMatchObject({ col: 17, row: 10 });
  });
  it('computes real Coulomb barriers', () => {
    expect(coulombBarrier(1, 1, 1, 1)).toBeCloseTo(0.6, 2);
    expect(CHANNEL_BY_ID.calpha.barrier).toBeGreaterThan(CHANNEL_BY_ID.alpha3.barrier);
  });
});

describe('economy', () => {
  it('doubles output every 25 levels', () => {
    expect(milestoneMult(24)).toBe(1);
    expect(milestoneMult(25)).toBe(2);
    expect(milestoneMult(50)).toBe(4);
  });
  it('buying deducts the cost', () => {
    const s = newGame(0);
    const m = computeMods(s);
    const cost = channelCost(s, 'pp', m);
    s.energy = cost * 1.5;
    expect(buyChannel(s, 'pp')).toBe(1);
    expect(s.channels.pp).toBe(2);
    expect(s.energy).toBeCloseTo(cost * 0.5);
    expect(buyChannel(s, 'pp')).toBe(0);
  });
  it('bulk cost is a geometric series', () => {
    const s = newGame(0);
    const m = computeMods(s);
    let manual = 0;
    const c = structuredClone(s);
    for (let i = 0; i < 10; i++) { manual += channelCost(c, 'pp', m); c.channels.pp++; }
    expect(channelCost(s, 'pp', m, 10)).toBeCloseTo(manual, -2);
  });
  it('gates reactions behind the Coulomb barrier', () => {
    const s = newGame(0);
    s.discovered.push('He');
    s.channels.alpha3 = 1;
    s.stocks.he4 = 1000;
    const m = computeMods(s);
    const c = colliderStats(s, m);
    expect(c.beam).toBeLessThan(CHANNEL_BY_ID.alpha3.barrier);
    expect(channelCapacity(s, 'alpha3', m, c)).toBe(0);
    s.slots[3]!.l = 10;
    s.slots[9]!.l = 10;
    const c2 = colliderStats(s, m);
    expect(channelCapacity(s, 'alpha3', m, c2)).toBeGreaterThan(0);
  });
});

describe('collider', () => {
  it('applies adjacency bonuses', () => {
    const s = newGame(0);
    s.energy = 1e30;
    placeComponent(s, 4, 'quad');
    const m = computeMods(s);
    expect(colliderStats(s, m).slots[4].bonus).toBeCloseTo(1.5); // next to dipole at 3
    placeComponent(s, 2, 'cryo');
    expect(colliderStats(s, m).slots[3].bonus).toBeCloseTo(1.25);
    placeComponent(s, 0, 'detector');
    expect(colliderStats(s, m).slots[0].bonus).toBeCloseTo(2);
    moveComponent(s, 0, 6);
    expect(colliderStats(s, m).slots[6].bonus).toBeCloseTo(1);
  });
  it('heat beyond cooling cuts efficiency', () => {
    const s = newGame(0);
    s.slots[3]!.l = 40;
    const st = colliderStats(s, computeMods(s));
    expect(st.ratio).toBeGreaterThan(1);
    expect(st.eff).toBeCloseTo(1 / st.ratio);
  });
});

describe('sim', () => {
  it('earns energy from pp fusion at the real Q-value', () => {
    const s = newGame(0);
    s.channels.source = 1;
    const r = tick(s, 1);
    // 1 MeV beam over the 0.6 MeV pp barrier: cross-section ×√(1/0.6)
    const xs = Math.sqrt(1 / CHANNEL_BY_ID.pp.barrier);
    expect(r.reactions.pp).toBeCloseTo(xs);
    expect(r.energy / r.reactions.pp!).toBeCloseTo(1.442e6);
  });
  it('tapping on the beat builds the combo', () => {
    const s = newGame(0);
    for (let i = 0; i < 5; i++) tapBunch(s, true);
    expect(s.combo).toBe(5);
    tapBunch(s, false);
    expect(s.combo).toBe(2);
  });
  it('Hoyle window grants carbon', () => {
    const s = newGame(0);
    s.hoylePending = 10;
    resolveHoyle(s, 'perfect');
    expect(s.stocks.c12).toBeGreaterThan(0);
    expect(s.hoylePending).toBe(0);
  });
});

describe('save & offline', () => {
  it('round-trips a save', () => {
    const s = newGame(0);
    s.energy = 12345;
    s.discovered.push('He');
    const back = deserialize(serialize(s))!;
    expect(back.energy).toBe(12345);
    expect(back.discovered).toContain('He');
    expect(deserialize('garbage!!')).toBeNull();
  });
  it('offline progress matches live play', () => {
    const a = newGame(0);
    a.channels.pp = 30; a.channels.source = 20; a.channels.pd = 10;
    a.made.D = 1;
    const b = structuredClone(a);
    for (let i = 0; i < 600; i++) tick(a, 1, { offline: true });
    b.lastSeen = 0;
    const rep = applyOffline(b, 600_000)!;
    expect(rep.seconds).toBe(600);
    expect(Math.abs(b.energy - a.energy) / a.energy).toBeLessThan(0.01);
  });
  it('caps offline time', () => {
    const s = newGame(0);
    s.lastSeen = 0;
    const rep = applyOffline(s, 10 * 3600 * 1000)!;
    expect(rep.capped).toBe(true);
    expect(rep.seconds).toBe(2 * 3600);
  });
});

describe('prestige', () => {
  it('collapse needs oxygen and resets the run', () => {
    const s = newGame(0);
    s.runEnergy = 1e25;
    expect(canCollapse(s)).toBe(false);
    s.discovered.push('He', 'C', 'N', 'O');
    s.research.push('cloud');
    expect(canCollapse(s)).toBe(true);
    const gain = stardustGain(s);
    expect(collapse(s)).toBe(gain);
    expect(s.stardust).toBe(gain);
    expect(s.channels.pp).toBe(1);
    expect(s.research).toHaveLength(0);
    expect(s.discovered).toContain('O');
  });
});
