import { describe, expect, it } from 'vitest';
import { DISCOVERIES, coreAtoms, CHANDRA, computeMods } from '../src/core/rules';
import { migrate } from '../src/core/save';
import { tick } from '../src/core/sim';
import { chainTick, equilibrium, chainMult } from '../src/core/chains';
import { FLOOD_T, actYield, bestFreeze, floodR, floodShares, freezeFlood } from '../src/core/rprocess';
import { buyRPerk, canSupernova, novaBlock, remnantGain, rperkOpen, supernova, KEPT_PERKS } from '../src/core/supernova';
import { newGame, type GameState } from '../src/core/state';
import { featureOpen, novaRungsAt } from '../src/data/ladder';
import { ACTINIDE_AT, ACTINIDE_ORDER, DAUGHTERS, PARENT_DEFS, ratio } from '../src/data/actinides';
import { scientistAvailable } from '../src/core/actions';

/** A Phase 3 finisher on a massive star with a full iron core, ready to explode. */
function readyToBlow(star = 'M'): GameState {
  const s = newGame(0);
  for (const d of DISCOVERIES) {
    if (!s.discovered.includes(d.sym)) s.discovered.push(d.sym);
    if (d.sym === 'Po') break;
  }
  s.collapses = 40;
  s.ironAt = 10;
  s.star = star;
  s.perks = { massive: 1, cosmic: 1, core: 12, dust: 5 };
  s.stardust = 5e6;
  s.totalStardust = 9e7;
  s.dustSinceNova = 9e7;
  s.stocks.fe56 = coreAtoms(CHANDRA) * 1.01;
  s.runEnergy = 1e40;
  s.quarks = 500;
  s.scientists = { bethe: 3 };
  s.hot = { Pm: 1e9 };
  s.metal = 1e12;
  return s;
}

describe('going supernova', () => {
  it('needs polonium, a massive star and a Chandrasekhar core', () => {
    expect(canSupernova(readyToBlow())).toBe(true);
    expect(novaBlock(readyToBlow('G'))).toBe('star');
    const light = readyToBlow();
    light.stocks.fe56 = coreAtoms(1.2);
    expect(novaBlock(light)).toBe('core');
    const early = readyToBlow();
    early.discovered = early.discovered.filter((x) => x !== 'Po');
    expect(novaBlock(early)).toBe('po');
  });

  it('resets Stardust and the constellation, keeps everything lifetime', () => {
    const s = readyToBlow();
    const before = { disc: s.discovered.length, quarks: s.quarks, collapses: s.collapses, hot: s.hot.Pm, sci: s.scientists.bethe, metal: s.metal };
    const gain = remnantGain(s);
    expect(gain).toBeGreaterThan(0);
    const r = supernova(s, 'G')!;
    expect(r.gain).toBe(gain);
    expect(s.stardust).toBe(0);
    expect(Object.keys(s.perks).sort()).toEqual(KEPT_PERKS.filter((k) => k === 'massive' || k === 'cosmic').sort());
    expect(s.supernovae).toBe(1);
    expect(s.remnantMass).toBe(gain);
    expect(s.dustSinceNova).toBe(0);
    expect(s.collapses).toBe(before.collapses + 1);
    expect(s.discovered.length).toBe(before.disc);
    expect(s.quarks).toBe(before.quarks);
    expect(s.scientists.bethe).toBe(before.sci);
    expect(s.hot.Pm).toBe(before.hot);
    // the old core and the explosion's nickel both seed the next stars
    expect(s.metal).toBeGreaterThan(before.metal + coreAtoms(CHANDRA));
    expect(s.research).toEqual([]);
    expect(s.flood?.k).toBe('ns');
    expect(s.remnants).toHaveLength(1);
    expect(s.remnants[0].m).toBeGreaterThanOrEqual(1.3);
    expect(s.remnants[0].m).toBeLessThanOrEqual(2.1);
  });

  it('leaves a neutron star from M and B, a black hole from O, WR and LBV', () => {
    for (const [star, k] of [['M', 'ns'], ['B', 'ns'], ['O', 'bh'], ['WR', 'bh'], ['LBV', 'bh']]) {
      const s = readyToBlow(star);
      supernova(s);
      expect(s.remnants[0].k).toBe(k);
    }
  });

  it('opens the Phase 4 rungs by supernova count', () => {
    const s = readyToBlow();
    expect(featureOpen(s, 'remnants')).toBe(false);
    supernova(s);
    expect(featureOpen(s, 'remnants')).toBe(true);
    expect(featureOpen(s, 'chains')).toBe(true);
    expect(featureOpen(s, 'rods')).toBe(false);
    expect(novaRungsAt(3).map((r) => r.feature)).toContain('freezeout');
  });

  it('buys Remnant perks by tier of remnant kind', () => {
    const s = readyToBlow();
    supernova(s);
    s.remnantMass = 1000;
    expect(buyRPerk(s, 'crab')).toBe(true);
    expect(rperkOpen(s, 'lighthouse')).toBe(true);
    expect(rperkOpen(s, 'disk')).toBe(false);
    expect(buyRPerk(s, 'disk')).toBe(false);
    const d0 = computeMods(newGame(0)).stardust;
    expect(computeMods(s).stardust).toBeCloseTo(d0 * 2);
  });

  it('brings Bell Burnell with the first neutron star', () => {
    const s = readyToBlow();
    expect(scientistAvailable(s, 'bell')).toBe(false);
    supernova(s);
    expect(scientistAvailable(s, 'bell')).toBe(true);
    expect(scientistAvailable(s, 'schwarzschild')).toBe(false);
  });
});

describe('the Neutron Flood', () => {
  it('climbs R monotonically and saturates', () => {
    let last = -1;
    for (let t = 0; t <= FLOOD_T; t += 0.5) {
      const r = floodR('ns', t);
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
    expect(floodR('ns', 1e9)).toBe(floodR('ns', FLOOD_T));
  });

  it('gains actinides up to the fission turn, then loses them to fission', () => {
    const peak = 187;
    let last = -1;
    for (let R = 0; R <= peak; R += 5) {
      const a = floodShares(R).act;
      expect(a).toBeGreaterThanOrEqual(last);
      last = a;
    }
    expect(floodShares(320).act).toBeLessThan(floodShares(peak).act / 5);
    expect(floodShares(320).fis).toBeGreaterThan(0.5);
  });

  it('is forgiving for neutron stars and sharp for black holes', () => {
    expect(actYield('ns', FLOOD_T)).toBeGreaterThan(0.7);
    expect(actYield('bh', bestFreeze('bh'))).toBeGreaterThan(actYield('ns', bestFreeze('ns')));
    expect(actYield('bh', FLOOD_T)).toBeLessThan(0.05);
  });

  it('turns the flood into Th and U on freeze-out, and finds them', () => {
    const s = readyToBlow();
    supernova(s);
    const r = freezeFlood(s, bestFreeze('ns'))!;
    expect(s.flood).toBeNull();
    expect(r.charted.length).toBeGreaterThan(20);
    // r-process production ratios
    expect(s.act.th232 / s.act.u238).toBeCloseTo(1.7);
    expect(s.act.u235 / s.act.u238).toBeCloseTo(1.4);
    tick(s, 1);
    expect(s.discovered).toContain('Th');
    expect(s.discovered).toContain('U');
  });

  it('freezes by itself at the end if nobody presses the button', () => {
    const s = readyToBlow();
    supernova(s);
    tick(s, 30);
    expect(s.flood).not.toBeNull(); // it waits for the player to watch it
    s.flood!.on = true;
    for (let i = 0; i < 25; i++) tick(s, 1);
    expect(s.flood).toBeNull();
    expect(s.act.u238).toBeGreaterThan(0);
  });

  it('pays fission Stardust for an overshoot', () => {
    const s = readyToBlow('O');
    supernova(s);
    const r = freezeFlood(s, FLOOD_T)!;
    expect(r.shares.fis).toBeGreaterThan(0.5);
    expect(r.dust).toBeGreaterThan(0);
    expect(s.stardust).toBe(r.dust);
  });
});

describe('decay chains', () => {
  it('uses real secular-equilibrium ratios', () => {
    const pa = DAUGHTERS.find((d) => d.sym === 'Pa')!.routes[0];
    expect(ratio(pa)).toBeCloseTo(4.65e-5, 6);
    const rn = DAUGHTERS.find((d) => d.sym === 'Rn')!.routes[0];
    expect(ratio(rn) / 2.34e-12).toBeCloseTo(1, 1);
    expect(PARENT_DEFS.th232.half).toBeGreaterThan(1e10);
  });

  it('grows daughters in toward equilibrium and never past it', () => {
    const s = newGame(0);
    s.act.u238 = 1e20;
    s.act.u235 = 1e20;
    const m = computeMods(s);
    chainTick(s, 60, m);
    const e = equilibrium(s, 'Pa');
    expect(s.chain.Pa).toBeGreaterThan(0);
    expect(s.chain.Pa).toBeLessThan(e * 0.1);
    for (let i = 0; i < 200; i++) chainTick(s, 60, m);
    expect(s.chain.Pa).toBeGreaterThan(e * 0.99);
    expect(s.chain.Pa).toBeLessThanOrEqual(e * 1.000001);
  });

  it('finds the daughters in the order the half-lives set: Pa, Ra, Ac, Rn, Fr, At', () => {
    // per atom of a mixed r-process parent stock, which daughter is most plentiful
    const s = newGame(0);
    s.act.th232 = 1.7;
    s.act.u238 = 1;
    s.act.u235 = 1.4;
    const eq = ACTINIDE_ORDER.slice(2, 6).map((sym) => equilibrium(s, sym));
    for (let i = 1; i < eq.length; i++) expect(eq[i]).toBeLessThan(eq[i - 1]);
    // with fresh neptunium, Fr then At
    s.act.np237 = 0.9;
    expect(equilibrium(s, 'At')).toBeLessThan(equilibrium(s, 'Fr'));
    // thresholds follow the same order of difficulty
    const at = ACTINIDE_ORDER.slice(2).map((x) => ACTINIDE_AT[x]);
    for (let i = 1; i < at.length; i++) expect(at[i]).toBeLessThan(at[i - 1]);
  });

  it('a bar only counts once the element before it is found', () => {
    const s = newGame(0);
    s.act.np237 = 1e20;
    const m = computeMods(s);
    for (let i = 0; i < 30; i++) chainTick(s, 600, m);
    expect(s.chain.Fr).toBeGreaterThan(0);
    expect(s.made.Fr ?? 0).toBe(0);
    s.discovered.push('Rn');
    chainTick(s, 600, m);
    expect(s.made.Fr).toBeGreaterThan(0);
    expect(s.made.At ?? 0).toBe(0);
  });

  it('bars keep their peak when the parent goes', () => {
    const s = newGame(0);
    s.discovered.push('Rn');
    s.act.np237 = 1e20;
    const m = computeMods(s);
    for (let i = 0; i < 60; i++) chainTick(s, 600, m);
    const peak = s.made.Fr;
    expect(peak).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) chainTick(s, 600, m);
    expect(s.act.np237).toBeLessThan(1e19);
    expect(s.made.Fr).toBe(peak);
    expect(s.chain.Fr).toBeLessThan(peak);
  });

  it('extinct plutonium-244 decays into thorium-232', () => {
    const s = newGame(0);
    s.act.pu244 = 1e20;
    const m = computeMods(s);
    for (let i = 0; i < 100; i++) chainTick(s, 3600 * 10, m);
    expect(s.act.pu244).toBeLessThan(1e20 * 0.01);
    expect(s.act.th232).toBeGreaterThan(1e20 * 0.98);
  });

  it('chain heat is a permanent energy multiplier', () => {
    const s = newGame(0);
    const m = computeMods(s);
    expect(chainMult(s, m)).toBe(1);
    s.act.u238 = 1e20;
    expect(chainMult(s, m)).toBeGreaterThan(1.5);
  });

  it('offline in coarse steps matches online', () => {
    const a = newGame(0);
    a.act.u238 = 1e20; a.act.u235 = 1.4e20; a.act.np237 = 9e19; a.act.th232 = 1.7e20;
    const b = migrate(JSON.parse(JSON.stringify(a)));
    const m = computeMods(a);
    for (let i = 0; i < 3600; i++) chainTick(a, 2, m);
    for (let i = 0; i < 12; i++) chainTick(b, 600, m);
    for (const sym of ['Pa', 'Ra', 'Ac', 'Rn', 'Fr', 'At']) expect(b.chain[sym] / a.chain[sym]).toBeCloseTo(1, 3);
    expect(b.act.np237 / a.act.np237).toBeCloseTo(1, 6);
  });
});

describe('the Oklo Pile', () => {
  it('burns uranium-235 down to the reserve and makes neutrons', () => {
    const s = readyToBlow();
    s.discovered.push('Th', 'U');
    s.act.u235 = 1e14;
    s.oklo.top = 1e14;
    s.oklo.reserve = 0.5;
    s.channels.oklo = 10;
    const e0 = s.energy;
    for (let i = 0; i < 100; i++) tick(s, 10);
    expect(s.act.u235).toBeGreaterThanOrEqual(0.5e14 - 1);
    expect(s.act.u235).toBeLessThan(0.6e14);
    expect(s.energy).toBeGreaterThan(e0);
  });
});

describe('saves', () => {
  it('migrates a Phase 3 save: Remnant Mass from all Stardust so far, empty stocks', () => {
    const raw = JSON.parse(JSON.stringify(newGame(0))) as Record<string, unknown>;
    for (const k of ['supernovae', 'dustSinceNova', 'act', 'chain', 'remnants', 'rperks', 'flood', 'oklo', 'rodPid', 'rcharted']) delete raw[k];
    raw.totalStardust = 12345;
    const s = migrate(raw);
    expect(s.dustSinceNova).toBe(12345);
    expect(s.act.u238).toBe(0);
    expect(s.remnants).toEqual([]);
    expect(s.flood).toBeNull();
    expect(s.oklo.reserve).toBe(0.5);
  });

  it('round-trips a pending flood', () => {
    const s = readyToBlow();
    supernova(s);
    const b = migrate(JSON.parse(JSON.stringify(s)));
    expect(b.flood).toEqual(s.flood);
    expect(b.remnants).toEqual(s.remnants);
  });
});
