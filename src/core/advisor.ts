import { CHANNELS, type ChannelId } from '../data/channels';
import { channelCost, channelUnlocked, colliderStats, computeMods, nextDiscovery } from './rules';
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
function sandbox(s: GameState): GameState {
  return { ...s, stocks: { ...s.stocks }, made: { ...s.made }, channels: { ...s.channels }, stats: { ...s.stats } };
}

/** Energy and target atoms per second over the second half of a short run, once buffers have settled. */
function runRate(s: GameState, target: string | undefined): { e: number; g: number } {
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
