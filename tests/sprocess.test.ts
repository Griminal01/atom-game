import { describe, expect, it } from 'vitest';
import { collapse } from '../src/core/actions';
import { computeMods, DISCOVERIES, nextDiscovery } from '../src/core/rules';
import { migrate } from '../src/core/save';
import { tick } from '../src/core/sim';
import {
  aimStation, aimTau, chartedCells, hotHeat, hotMult, nextStation, sealHot, sprocess, sproOpen, DISCOVERY_AT, S_GROW,
} from '../src/core/sprocess';
import { newGame, type GameState } from '../src/core/state';
import { featureOpen, nextRung, rungsAt } from '../src/data/ladder';
import { STATIONS, STATION_INDEX, captureShare, capturesTo, gameHalf } from '../src/data/nuclides';

/** A save that found iron `ago` collapses back, with seeds in the pool. */
function ironAge(ago: number, metal = 1e15): GameState {
  const s = newGame(0);
  s.collapses = 30;
  s.ironAt = 30 - ago;
  // everything up to iron, as a Phase 2 finisher has
  for (const d of DISCOVERIES.slice(0, DISCOVERIES.findIndex((x) => x.sym === 'Fe') + 1)) if (!s.discovered.includes(d.sym)) s.discovered.push(d.sym);
  s.perks.massive = 1;
  s.perks.cosmic = 1;
  s.metal = metal;
  return s;
}

const total = (s: GameState) => s.spro.x.reduce((a, b) => a + b, 0) + s.spro.w.reduce((a, b) => a + b, 0);

describe('the s-process chain', () => {
  it('has one station per element from iron to bismuth, in order', () => {
    expect(STATIONS[0].sym).toBe('Fe');
    expect(STATIONS[STATIONS.length - 1].sym).toBe('Bi');
    STATIONS.forEach((st, i) => expect(st.z).toBe(26 + i));
    // the climb from ⁵⁶Fe to ²⁰⁹Bi takes about 150 captures
    expect(capturesTo(STATIONS.length - 1)).toBeGreaterThan(140);
    expect(capturesTo(STATIONS.length - 1)).toBeLessThan(175);
  });

  it('conserves nuclei and never captures more neutrons than it makes', () => {
    const s = ironAge(1);
    const m = computeMods(s);
    let fed = 0;
    for (let k = 0; k < 400; k++) {
      s.stocks.n = 1e12;
      const r = sprocess(s, 1, m, 1, 0.3);
      fed += r.feed;
      expect(r.used).toBeLessThanOrEqual(r.n * 1.0000001);
    }
    expect(total(s)).toBeCloseTo(fed, -2);
    expect(s.made.Cu).toBeGreaterThan(0);
  });

  it('moves nuclei at most one station per step, however long the step', () => {
    const s = ironAge(1);
    const m = computeMods(s);
    s.stocks.n = 1e20;
    sprocess(s, 3600, m, 1, 1);
    expect(s.spro.x.slice(2).every((v) => v === 0)).toBe(true);
  });

  it('a denser neutron flux captures through the branch points', () => {
    const kr = STATIONS[STATION_INDEX.Kr].branch!;
    expect(captureShare(kr, 1e8)).toBeLessThan(0.5);
    expect(captureShare(kr, 1e10)).toBeGreaterThan(0.85);
    // ²¹⁰Po never captures: it alpha-decays back to lead
    expect(captureShare(STATIONS[STATION_INDEX.Bi].branch!, 1e12)).toBe(0);
  });

  it('aims further with more neutrons per seed, and re-aims only with the Exposure Controller', () => {
    expect(aimTau(STATION_INDEX.Pb)).toBeGreaterThan(aimTau(STATION_INDEX.Sr));
    const s = ironAge(1);
    s.spro.aim = STATION_INDEX.Cu;
    s.discovered.push('Cu');
    expect(aimStation(s, computeMods(s))).toBe(STATION_INDEX.Cu); // by hand it stays put
    const t = ironAge(3);
    t.spro.aim = STATION_INDEX.Cu;
    t.discovered.push('Cu');
    expect(aimStation(t, computeMods(t))).toBe(nextStation(t)); // the controller follows the next find
  });

  it('discovers the elements past iron in order, through the Chart', () => {
    const s = ironAge(1, 1e14);
    s.channels.n13c = 1;
    expect(nextDiscovery(s)?.sym).toBe('Cu');
    s.made.Cu = DISCOVERY_AT.Cu;
    s.made.Po = 1e30; // overshoot past the frontier doesn't count until the chain gets there
    tick(s, 0.1);
    expect(s.discovered).toContain('Cu');
    expect(s.discovered).not.toContain('Po');
    expect(nextDiscovery(s)?.sym).toBe('Zn');
    expect(DISCOVERIES.findIndex((d) => d.sym === 'Po')).toBe(DISCOVERIES.findIndex((d) => d.sym === 'Bi') + 1);
    expect(chartedCells(s)).toBeGreaterThan(0);
  });

  it('bars climb steeply to yttrium, then cost a gently rising neutron exposure each', () => {
    const zs = [...STATIONS.filter((st) => st.z > 28).map((st) => st.sym), 'Po'];
    for (let i = 1; zs[i] !== 'Y'; i++) expect(DISCOVERY_AT[zs[i]]).toBeGreaterThan(DISCOVERY_AT[zs[i - 1]]);
    const cost = (sym: string) => DISCOVERY_AT[sym] * aimTau(sym === 'Po' ? STATIONS.length - 1 : STATION_INDEX[sym]);
    // past the knee each element costs a little more exposure than the one before (bar the lead neck)
    expect(cost('Nb') / cost('Zr')).toBeGreaterThan(S_GROW * 0.93);
    expect(cost('Nb') / cost('Zr')).toBeLessThan(S_GROW * 1.07);
    expect(cost('Pb') / cost('Zr')).toBeGreaterThan(5);
    expect(DISCOVERY_AT.Po).toBeLessThan(DISCOVERY_AT.Bi);
  });
});

describe('Phase 3 on the Star Ladder', () => {
  it('rungs count from the collapse that first found iron', () => {
    const s = newGame(0);
    s.collapses = 12;
    expect(sproOpen(s)).toBe(false);
    expect(nextRung(s)?.afterIron).toBeFalsy();
    s.ironAt = 12;
    expect(nextRung(s)?.feature).toBe('sprocess');
    s.collapses = 13;
    expect(sproOpen(s)).toBe(true);
    expect(rungsAt(s, 13).map((r) => r.feature)).toEqual(['sprocess']);
    expect(rungsAt(s, 14).map((r) => r.feature)).toEqual(['hotcell']);
    expect(rungsAt(s, 15).map((r) => r.feature)).toEqual(['autoaim']);
  });

  it('records the collapse when iron is first discovered', () => {
    const s = newGame(0);
    s.collapses = 9;
    s.made.Fe = 1e9;
    for (const d of DISCOVERIES) if (d.sym !== 'Fe') s.discovered.push(d.sym);
    s.discovered = s.discovered.filter((x) => !DISCOVERIES.slice(DISCOVERIES.findIndex((d) => d.sym === 'Cu')).some((d) => d.sym === x));
    tick(s, 0.1);
    expect(s.discovered).toContain('Fe');
    expect(s.ironAt).toBe(9);
  });

  it('a collapse feeds the iron core into the next star’s seeds and empties the zone', () => {
    const s = ironAge(1, 1e10);
    s.discovered.push('O');
    s.runEnergy = 1e40;
    s.stocks.fe56 = 2e17;
    s.spro.x[5] = 1e9;
    s.hot.Ni = 1e12;
    collapse(s);
    expect(s.metal).toBeCloseTo(1e10 * 0.6 + 2e17, -8);
    expect(s.spro.x.every((v) => v === 0)).toBe(true);
    expect(s.hot.Ni).toBe(1e12); // the Hot Cell survives
  });

  it('migrates old saves: iron finders get their rungs from the next collapse', () => {
    const old = newGame(0) as unknown as Record<string, unknown>;
    delete old.ironAt; delete old.spro; delete old.metal; delete old.hot; delete old.bmade;
    (old.discovered as string[]).push('Fe');
    old.collapses = 20;
    const s = migrate(old as never);
    expect(s.ironAt).toBe(20);
    expect(s.spro.x).toHaveLength(STATIONS.length);
    expect(featureOpen(s, 'sprocess')).toBe(false);
    const fresh = migrate(newGame(0));
    expect(fresh.ironAt).toBe(-1);
  });
});

describe('the Hot Cell', () => {
  it('seals parked isotopes, heats, and decays with the real half-life', () => {
    const s = ironAge(2);
    const i = STATION_INDEX.Co;
    s.spro.w[i] = 1e15;
    expect(sealHot(s, 'Co')).toBe(1e15);
    expect(s.spro.w[i]).toBe(0);
    expect(hotHeat(s)).toBeGreaterThan(0);
    const m = computeMods(s);
    expect(hotMult(s, m)).toBeGreaterThan(1);
    const half = gameHalf(STATIONS[i].branch!);
    for (let t = 0; t < 10; t++) tick(s, half / 10, { offline: true });
    expect(s.hot.Co).toBeCloseTo(5e14, -12);
  });

  it('stays shut until its rung', () => {
    const s = ironAge(1);
    s.spro.w[STATION_INDEX.Co] = 1e9;
    expect(sealHot(s, 'Co')).toBe(0);
  });
});

describe('star classes and the s-process', () => {
  it('low-mass stars favour the ¹³C pocket, massive ones the ²²Ne burner', () => {
    const a = ironAge(1); a.star = 'A';
    const wr = ironAge(1); wr.star = 'WR';
    const ma = computeMods(a), mw = computeMods(wr);
    expect(ma.channel.n13c).toBeGreaterThan(mw.channel.n13c);
    expect(mw.channel.n22ne).toBeGreaterThan(ma.channel.n22ne);
  });
});
