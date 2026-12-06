import { describe, expect, it } from 'vitest';
import { levelScientist, recruitScientist, scientistAvailable } from '../src/core/actions';
import { featureOpen } from '../src/data/ladder';
import { adviseBuys, buyByAdvice, cachedAdvice, pickBuy, planBuys, type Advice } from '../src/core/advisor';
import { automate, levelReactions } from '../src/core/auto';
import { channelCost, computeMods } from '../src/core/rules';
import { newGame, type GameState } from '../src/core/state';

/** A small running reactor: pp chain, an ion source, helium found. */
function running(): GameState {
  const s = newGame(0);
  s.tut = 99;
  s.channels.source = 1;
  s.channels.pp = 5;
  s.channels.pd = 3;
  s.discovered.push('He');
  s.made.D = 1;
  s.made.He3 = 1; // deuterium and helium-3 seen: their reactions are open
  s.energy = 1e9;
  return s;
}

/** Advice written by hand, so the picks are easy to follow. */
function fake(per: Advice['per'], extra: Partial<Advice> = {}): Advice {
  return { base: 1, per, ...extra };
}

describe('Stanisław Ulam', () => {
  it('joins for 5 quarks with no element needed and trains to Lv 5', () => {
    const s = newGame(0);
    s.quarks = 5;
    s.data = 1e9;
    expect(recruitScientist(s, 'ulam')).toBe(true);
    for (let k = 0; k < 4; k++) expect(levelScientist(s, 'ulam')).toBe(true);
    expect(levelScientist(s, 'ulam')).toBe(false);
    expect(computeMods(s).advisor).toBe(5);
  });

  it('recruiting him in the first run does not open the Collaboration early', () => {
    const s = newGame(0);
    s.quarks = 5;
    expect(recruitScientist(s, 'ulam')).toBe(true);
    expect(featureOpen(s, 'scientists')).toBe(false);
    expect(scientistAvailable(s, 'adams')).toBe(false);
  });

  it('picks the shortest payback for income, the most element per eV when chasing', () => {
    const s = running();
    const m = computeMods(s);
    const cp = channelCost(s, 'pp', m), cd = channelCost(s, 'pd', m);
    // pp pays back fastest; pd is the only one that speeds the element up
    const a = fake({
      pp: { gain: cp, payback: 1, goal: 0 },
      pd: { gain: cd / 100, payback: 100, goal: 5 },
    });
    expect(pickBuy(s, a, 'energy', true)).toBe('pp');
    expect(pickBuy(s, a, 'element', true)).toBe('pd');
    // nothing helps the element: chasing falls back to income
    const b = fake({ pp: { gain: cp, payback: 1, goal: 0 }, pd: { gain: cd / 100, payback: 100, goal: 0 } });
    expect(pickBuy(s, b, 'element', true)).toBe('pp');
  });

  it('only builds new reactions when allowed (Lv 5)', () => {
    const s = running();
    const m = computeMods(s);
    expect(s.channels.he3).toBe(0);
    s.energy = 1e14; // helium-3 fusion is dear
    const a = fake({ he3: { gain: 1e12, payback: 1e-3, goal: 0 }, pp: { gain: channelCost(s, 'pp', m) / 50, payback: 50, goal: 0 } });
    expect(pickBuy(s, a, 'energy', true)).toBe('pp');
    expect(pickBuy(s, a, 'energy', false)).toBe('he3');
  });

  it('spreads buys as prices rise, spending only above the reserve each time', () => {
    const s = running();
    const m = computeMods(s);
    // equal gains: the cheaper reaction goes first until it costs more than the other
    s.energy = 1e12;
    const g = channelCost(s, 'pd', m);
    const a = fake({ pp: { gain: g, payback: 1, goal: 0 }, pd: { gain: g, payback: 1, goal: 0 } });
    const n = buyByAdvice(s, a, 'energy', true, 0.7, 1000);
    expect(n).toBeGreaterThan(1);
    // like the PLC's own auto-buy: no buy costs more than 30% of what's left, so there's always some
    expect(s.energy).toBeGreaterThan(0);
    expect(Math.min(channelCost(s, 'pp', m), channelCost(s, 'pd', m))).toBeGreaterThan(s.energy * 0.3);
    expect(s.channels.pp).toBeGreaterThan(5);
    expect(s.channels.pd).toBeGreaterThan(3);
  });

  it('steers the PLC auto-buy from Lv 3; before that it levels evenly', () => {
    const plain = running();
    const smart = running();
    for (const s of [plain, smart]) { s.research.push('plc'); s.scientists.ulam = 2; }
    const m = computeMods(plain);
    m.autoBuy = true;
    const ref = running();
    levelReactions(ref, m);
    automate(plain, m);
    expect(plain.channels).toEqual(ref.channels); // Lv 2: unchanged
    smart.scientists.ulam = 3;
    const m3 = computeMods(smart);
    m3.autoBuy = true;
    const rep = automate(smart, m3);
    expect(rep.bought).toBeGreaterThan(0);
    // it bought what the advice ranks first
    const a = adviseBuys(running());
    expect(a.best).toBeDefined();
    expect(smart.channels[a.best!]).toBeGreaterThan(running().channels[a.best!]);
  });

  it('reuses its advice between passes, and measures again when stale', () => {
    const s = running();
    const a = cachedAdvice(s, 15);
    s.time += 5;
    expect(cachedAdvice(s, 15)).toBe(a);
    s.time += 20;
    expect(cachedAdvice(s, 15)).not.toBe(a);
  });

  it('plans the next three buys and leaves the game untouched', () => {
    const s = running();
    const snap = JSON.stringify(s);
    const a = adviseBuys(s);
    const p = planBuys(s, a, 'energy');
    expect(p.ids.length).toBe(3);
    expect(p.cost).toBeGreaterThan(0);
    expect(JSON.stringify(s)).toBe(snap);
  });
});
