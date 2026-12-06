import { CHANNELS, CNO_C_TO_N, type ChannelId } from '../data/channels';
import { DECAYS, ISOTOPES, type Iso } from '../data/isotopes';
import { newAchievements } from '../data/achievements';
import type { Mods } from './mods';
import {
  DISCOVERIES, channelCapacity, channelUnlocked, colliderStats, computeMods, discoveryMult, photoShare,
  type ColliderStats,
} from './rules';
import { rand, type GameState } from './state';
import { driftOrbit } from './steering';
import { hotDecay, share22From, sprocess, type SProStep } from './sprocess';
import { chainTick } from './chains';
import { floodTick, type FloodResult } from './rprocess';

export type SimEvent =
  | { k: 'discovery'; sym: string; quarks: number }
  | { k: 'quench'; slot: number }
  | { k: 'hoyle' }
  | { k: 'exotic'; kind: ExoticKind }
  | { k: 'unlock'; id: ChannelId }
  | { k: 'ring'; n: number }
  | { k: 'achievement'; id: string }
  | { k: 'freeze'; r: FloodResult };

/** Discovering this element builds the second ring. */
export const RING2_AT = 'Ne';

/** Most a side branch may take of a contested input per step: it lives on a minor isotope. */
export const SIDE_SHARE = 0.15;

export type ExoticKind = 'higgs' | 'muon' | 'pentaquark' | 'tetraquark' | 'darkmatter';

export interface TickResult {
  energy: number;
  data: number;
  /** reactions performed per channel */
  reactions: Partial<Record<ChannelId, number>>;
  /** fraction of capacity actually used per channel (1 = not starved) */
  util: Partial<Record<ChannelId, number>>;
  events: SimEvent[];
  /** energy released by radioactive decay this step (already included in `energy`) */
  decay: number;
  /** energy lost to iron photodisintegration this step (already taken off `energy`) */
  photo: number;
  /** the s-process this step, when it ran */
  spro?: SProStep;
}

export function emptyResult(): TickResult {
  return { energy: 0, data: 0, reactions: {}, util: {}, events: [], decay: 0, photo: 0 };
}

/**
 * Run every reaction channel for dt seconds. Channels run in chain order, each
 * limited by the stock of its inputs. Reactions that want the same isotope share
 * it max-min fairly (small demands are met in full, the rest split evenly);
 * side branches get at most SIDE_SHARE of it.
 */
export function produce(s: GameState, dt: number, m: Mods, c: ColliderStats, out: TickResult, mult = 1, manual = false): void {
  const eMult = 1e6 * m.energy * discoveryMult(s);
  // outstanding demand per input, so a contested isotope is shared fairly
  // instead of going to whichever reaction happens to run first
  const caps: number[] = [];
  const pending: Partial<Record<Iso, { main: Map<number, number>; side: Map<number, number> }>> = {};
  CHANNELS.forEach((def, i) => {
    const cap = def.id === 'source' ? 0 : channelCapacity(s, def.id, m, c, manual) * dt * mult;
    caps[i] = cap;
    if (cap <= 0) return;
    for (const k in def.inputs) {
      const p = (pending[k as Iso] ??= { main: new Map(), side: new Map() });
      (def.side ? p.side : p.main).set(i, cap * def.inputs[k as Iso]!);
    }
  });
  CHANNELS.forEach((def, i) => {
    const cap = caps[i];
    if (cap <= 0) return;
    let n = cap;
    for (const k in def.inputs) {
      const iso = k as Iso;
      const need = def.inputs[iso]!;
      const p = pending[iso]!;
      const stock = Math.max(0, s.stocks[iso]);
      const sidePool = Math.min(sum(p.side), SIDE_SHARE * stock);
      const allow = def.side ? fairShare(p.side, sidePool, i) : fairShare(p.main, stock - sidePool, i);
      n = Math.min(n, allow / need);
    }
    for (const k in def.inputs) {
      const p = pending[k as Iso]!;
      (def.side ? p.side : p.main).delete(i);
    }
    if (def.q < 0) n = Math.min(n, s.energy / (-def.q * eMult));
    // the Oklo Pile burns the permanent uranium-235 stock, leaving the reserve alone
    if (def.id === 'oklo') n = Math.min(n, Math.max(0, s.act.u235 - s.oklo.reserve * s.oklo.top));
    if (n <= 0) { out.util[def.id] = 0; return; }
    for (const k in def.inputs) s.stocks[k as Iso] -= def.inputs[k as Iso]! * n;
    if (def.id === 'oklo') s.act.u235 = Math.max(0, s.act.u235 - n);
    for (const k in def.outputs) {
      const iso = k as Iso;
      const amt = def.outputs[iso]! * n;
      addAtoms(s, iso, amt);
    }
    if (def.id === 'cno') {
      // the slow ¹⁴N(p,γ) step parks a share of the carbon as nitrogen
      const conv = s.stocks.c12 * (1 - Math.exp(-CNO_C_TO_N * dt * mult));
      s.stocks.c12 -= conv;
      addAtoms(s, 'n14', conv);
    }
    const e = n * def.q * eMult;
    s.energy += e;
    if (e > 0) { s.runEnergy += e; s.lifetimeEnergy += e; }
    out.energy += e;
    out.reactions[def.id] = (out.reactions[def.id] ?? 0) + n;
    out.util[def.id] = n / cap;
    s.stats.reactions += n;
  });
}

function sum(m: Map<number, number>): number {
  let a = 0;
  for (const v of m.values()) a += v;
  return a;
}

/** Max-min fair allocation of `budget` among `wants`: the share consumer `id` may take. */
export function fairShare(wants: Map<number, number>, budget: number, id: number): number {
  const mine = wants.get(id) ?? 0;
  if (budget <= 0) return 0;
  const ws = [...wants.values()].sort((a, b) => a - b);
  let rem = budget;
  for (let j = 0; j < ws.length; j++) {
    const level = rem / (ws.length - j);
    if (ws[j] >= level) return Math.min(mine, level);
    rem -= ws[j];
  }
  return mine;
}

/** Radioactive stocks decay toward stability, releasing their decay energy. */
export function decay(s: GameState, dt: number, m: Mods, out: TickResult): void {
  const eMult = 1e6 * m.energy * discoveryMult(s);
  for (const k of Object.keys(DECAYS) as Iso[]) {
    const d = DECAYS[k]!;
    const n = s.stocks[k] * (1 - Math.exp((-Math.LN2 * dt) / d.halfLife));
    if (n <= 0) continue;
    s.stocks[k] -= n;
    addAtoms(s, d.into, n);
    const e = n * d.q * eMult * m.decay;
    s.energy += e;
    s.runEnergy += e;
    s.lifetimeEnergy += e;
    out.energy += e;
    out.decay += e;
  }
}

/**
 * The Iron Wall. A heavy iron core heats until gamma rays tear iron back into helium,
 * absorbing 124 MeV each: a growing share of this step's output is lost, and some
 * iron turns back into ⁴He.
 */
export function photodisintegrate(s: GameState, dt: number, m: Mods, out: TickResult): void {
  const share = photoShare(s, m);
  if (share <= 0 || out.energy <= 0) return;
  const lost = Math.min(s.energy, out.energy * share);
  s.energy -= lost;
  out.energy -= lost;
  out.photo += lost;
  const n = s.stocks.fe56 * (1 - Math.exp(-0.01 * share * dt));
  s.stocks.fe56 -= n;
  s.stocks.he4 += 13 * n;
}

export function addAtoms(s: GameState, iso: Iso, amt: number): void {
  s.stocks[iso] += amt;
  // discovery counts the main isotope; D and ³He are tracked on their own
  if (iso === 'd') s.made.D = (s.made.D ?? 0) + amt;
  else if (iso === 'he3') s.made.He3 = (s.made.He3 ?? 0) + amt;
  else {
    const el = ISOTOPES[iso].el;
    s.made[el] = (s.made[el] ?? 0) + amt;
  }
}

export interface TickOpts {
  offline?: boolean;
}

export function tick(s: GameState, dt: number, opts: TickOpts = {}): TickResult {
  const out = emptyResult();
  const m = computeMods(s);
  const c = colliderStats(s, m);
  const unlockedBefore = CHANNELS.filter((d) => channelUnlocked(s, d.id, m)).map((d) => d.id);

  produce(s, dt, m, c, out);
  if (s.stocks.n > 0 || s.spro.w.some((w) => w > 0)) {
    const e0 = s.energy;
    out.spro = sprocess(s, dt, m, 1e6 * m.energy * discoveryMult(s), share22From(out.reactions.n13c ?? 0, out.reactions.n22ne ?? 0));
    out.energy += s.energy - e0;
    out.decay += out.spro.heat * m.decay * 1e6 * m.energy * discoveryMult(s);
  }
  hotDecay(s, dt);
  chainTick(s, dt, m);
  const frozen = floodTick(s, dt);
  if (frozen) out.events.push({ k: 'freeze', r: frozen });
  decay(s, dt, m, out);
  photodisintegrate(s, dt, m, out);

  const dData = c.dataRate * dt;
  s.data += dData;
  out.data = dData;

  s.time += dt;
  s.totalTime += dt;
  driftOrbit(s, dt);
  s.buffs = s.buffs.filter((b) => b.until > s.time);

  // discoveries
  for (const d of DISCOVERIES) {
    if (s.discovered.includes(d.sym)) continue;
    if (d.after && !s.discovered.includes(d.after)) continue;
    if ((s.made[d.sym] ?? 0) >= d.threshold) {
      s.discovered.push(d.sym);
      s.quarks += d.quarks;
      out.events.push({ k: 'discovery', sym: d.sym, quarks: d.quarks });
      // Phase 3's Star Ladder rungs count from the collapse that first found iron
      if (d.sym === 'Fe' && s.ironAt < 0 && !s.lab) s.ironAt = s.collapses;
      // carbon burning needs more beam than one ring gives: the Synchrotron comes online
      if (d.sym === RING2_AT && s.rings < 2) {
        s.rings = 2;
        out.events.push({ k: 'ring', n: 2 });
      }
    }
  }
  const m2 = computeMods(s);
  for (const def of CHANNELS) {
    if (!unlockedBefore.includes(def.id) && channelUnlocked(s, def.id, m2)) out.events.push({ k: 'unlock', id: def.id });
  }

  if (!opts.offline) {
    // quench risk when running hot
    if (c.ratio > 1) {
      const p = (c.ratio - 1) * 0.06 * m.quenchChance * dt;
      if (rand(s) < p) {
        const cands = s.slots.map((sl, i) => (sl && sl.t !== 'cryo' && sl.q <= s.time ? i : -1)).filter((i) => i >= 0);
        if (cands.length) {
          const i = cands[Math.floor(rand(s) * cands.length)];
          s.slots[i]!.q = s.time + (m.autoVent ? 3 : 30);
          s.stats.quenches++;
          out.events.push({ k: 'quench', slot: i });
        }
      }
    }
    // Hoyle resonance window
    if (channelUnlocked(s, 'alpha3', m) && s.channels.alpha3 > 0) {
      if (s.hoyleAt === 0) s.hoyleAt = s.time + 20;
      if (s.hoylePending && s.time > s.hoylePending) {
        s.hoylePending = 0; // missed it
      }
      if (!s.hoylePending && s.time >= s.hoyleAt) {
        s.hoylePending = s.time + 12;
        s.hoyleAt = s.time + 50 + rand(s) * 40;
        out.events.push({ k: 'hoyle' });
      }
    }
    // exotic particle fly-by
    if (s.time >= s.exoticAt) {
      s.exoticAt = s.time + (100 + rand(s) * 140) / m.exoticFreq;
      const r = rand(s);
      const kind: ExoticKind = r < 0.3 ? 'higgs' : r < 0.55 ? 'muon' : r < 0.75 ? 'tetraquark' : r < 0.92 ? 'pentaquark' : 'darkmatter';
      out.events.push({ k: 'exotic', kind });
    }
  } else {
    s.hoylePending = 0;
  }
  // achievements: once per sim second is plenty
  if (Math.floor(s.time) !== Math.floor(s.time - dt)) {
    for (const id of newAchievements(s)) {
      s.achievements.push(id);
      out.events.push({ k: 'achievement', id });
    }
  }
  return out;
}

/** Instant production worth `seconds` of every channel (taps, exotic rewards). */
export function burst(s: GameState, seconds: number, mult = 1): TickResult {
  const out = emptyResult();
  const m = computeMods(s);
  const c = colliderStats(s, m);
  produce(s, seconds, m, c, out, mult, true); // a burst is a hand-fired bunch: it works without the source
  return out;
}
