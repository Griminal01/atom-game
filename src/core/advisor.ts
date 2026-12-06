import { CHANNELS, type ChannelId } from '../data/channels';
import { ringOf } from '../data/components';
import { channelCost, channelUnlocked, colliderStats, computeMods, nextDiscovery, upgradeCost, upgradeMaxAffordable } from './rules';
import { emptyResult, produce } from './sim';
import type { GameState } from './state';

export interface BuyAdvice {
  /** extra energy per second one more level would bring, measured over a short sandbox run */
  gain: number;
  /** seconds of that extra income to pay the level back */
  payback: number;
  /** extra atoms per second of the next element to discover */
  goal: number;
}

export interface Advice {
  base: number;
  /** current production of the goal element, atoms per second */
  baseGoal?: number;
  per: Partial<Record<ChannelId, BuyAdvice>>;
  /** the reaction whose next level pays for itself soonest */
  best?: ChannelId;
  /** the reaction whose next level speeds up the next discovery most per eV spent */
  goal?: ChannelId;
  /** element the goal advice is for */
  target?: string;
}

const STEPS = 20;
const MEASURE_FROM = 10;

/** A throwaway copy of the parts of the state that production touches. */
export function sandbox(s: GameState): GameState {
  return { ...s, stocks: { ...s.stocks }, made: { ...s.made }, channels: { ...s.channels }, stats: { ...s.stats }, slots: [...s.slots] };
}

/** Energy and target atoms per second over the second half of a short run, once buffers have settled. */
export function runRate(s: GameState, target: string | undefined): { e: number; g: number } {
  const m = computeMods(s);
  const c = colliderStats(s, m);
  let e = 0;
  let g0 = 0;
  for (let i = 0; i < STEPS; i++) {
    if (i === MEASURE_FROM && target) g0 = s.made[target] ?? 0;
    const out = emptyResult();
    produce(s, 1, m, c, out);
    if (i >= MEASURE_FROM) e += out.energy;
  }
  const g = target ? ((s.made[target] ?? 0) - g0) : 0;
  return { e: e / (STEPS - MEASURE_FROM), g: g / (STEPS - MEASURE_FROM) };
}

/**
 * For each unlocked reaction, what one more level is worth: run the reactor
 * briefly with and without it. Starved reactions show their real (tiny) gain,
 * which is exactly what a player needs to know before buying.
 */
export function adviseBuys(s: GameState): Advice {
  const m = computeMods(s);
  const target = nextDiscovery(s)?.sym;
  const b = runRate(sandbox(s), target);
  const per: Advice['per'] = {};
  let best: ChannelId | undefined;
  let bestPay = Infinity;
  let goal: ChannelId | undefined;
  let goalScore = 0;
  if (s.channels.source <= 0) return { base: b.e, per };
  for (const def of CHANNELS) {
    if (!channelUnlocked(s, def.id, m)) continue;
    const sb = sandbox(s);
    sb.channels[def.id] += 1;
    const r = runRate(sb, target);
    const gain = r.e - b.e;
    const cost = channelCost(s, def.id, m, 1);
    const payback = gain > 0 ? cost / gain : Infinity;
    // ignore rounding noise: a real speed-up is at least 0.1% of current production
    const dg = r.g - b.g;
    const goalGain = dg > b.g * 1e-3 ? dg : 0;
    per[def.id] = { gain, payback, goal: goalGain };
    if (payback < bestPay) { bestPay = payback; best = def.id; }
    if (goalGain / cost > goalScore) { goalScore = goalGain / cost; goal = def.id; }
  }
  return { base: b.e, baseGoal: b.g, per, best, goal, target };
}

// ------------------------------------------------------------------ collider parts

export interface PartAdvice {
  /** levels the current buy mode would add */
  n: number;
  cost: number;
  /** extra energy per second those levels bring (negative: they overheat the ring) */
  gain: number;
  /** extra Data per second */
  data: number;
  /** seconds of the extra energy to pay the levels back */
  payback: number;
}

export interface PartsAdvice {
  base: number;
  per: Record<number, PartAdvice>;
  /** the slot whose next levels pay for themselves soonest */
  best?: number;
}

/**
 * What the next levels of each ring part are worth, the same way the Reactor advisor
 * judges reactions: run the reactor briefly with and without them. A detector's worth
 * is Data, a cryo plant's only shows while the ring runs hot.
 */
export function adviseParts(s: GameState, mode: 1 | 10 | 0 = 1): PartsAdvice {
  const m = computeMods(s);
  const base = runRate(sandbox(s), undefined).e;
  const d0 = colliderStats(s, m).dataRate;
  const per: PartsAdvice['per'] = {};
  let best: number | undefined;
  let bestPay = Infinity;
  s.slots.forEach((sl, i) => {
    const r = ringOf(i);
    if (!sl || r < 0 || r >= s.rings || sl.q > s.time) return;
    const n = mode === 0 ? Math.max(1, upgradeMaxAffordable(s, i, m)) : mode;
    const sb = sandbox(s);
    sb.slots[i] = { ...sl, l: sl.l + n };
    const e = runRate(sb, undefined).e;
    const gain = e - base;
    const cost = upgradeCost(s, i, m, n);
    // ignore rounding noise: a real gain is at least 0.01% of current production
    const real = gain > Math.abs(base) * 1e-4;
    const payback = real ? cost / gain : Infinity;
    per[i] = { n, cost, gain: real || gain < 0 ? gain : 0, data: colliderStats(sb, m).dataRate - d0, payback };
    if (payback < bestPay) { bestPay = payback; best = i; }
  });
  return { base, per, best };
}
