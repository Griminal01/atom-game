/**
 * Phase 4: the Neutron Flood (the r-process). Right after a supernova, neutrons flood the seed
 * nuclei far faster than they can β-decay. The neutron-to-seed ratio R climbs as
 * R = R_max · (1 − e^(−t/τ)); the player calls freeze-out, and how far R got decides what the
 * matter becomes. Past N = 82 and N = 126 the path climbs the second and third peaks; past
 * R ≈ 150 it reaches the actinides; push it much further and the heaviest nuclei fission.
 */
import { PARENTS, PARENT_DEFS, R_ONLY } from '../data/actinides';
import type { RemnantKind } from '../data/remnants';
import { featureOpen } from '../data/ladder';
import { computeMods } from './rules';
import type { GameState } from './state';

/** Seconds a flood lasts before it freezes out by itself. */
export const FLOOD_T = 20;

export interface FloodModel { rmax: number; tau: number; mass: number }
/** Neutron stars: a gentle, forgiving flood. Black holes: more matter, a steeper climb into fission. */
export const FLOOD_MODEL: Record<RemnantKind, FloodModel> = {
  ns: { rmax: 215, tau: 6, mass: 1 },
  bh: { rmax: 330, tau: 4, mass: 1.5 },
};

const sig = (x: number) => 1 / (1 + Math.exp(-x));

export function floodR(k: RemnantKind, t: number): number {
  const f = FLOOD_MODEL[k];
  return f.rmax * -Math.expm1(-Math.max(0, Math.min(FLOOD_T, t)) / f.tau);
}

export interface FloodShares {
  /** share of matter past the N = 82 waiting point (second peak) */
  p2: number;
  /** past N = 126 (third peak) */
  p3: number;
  /** reaching the actinides and staying there */
  act: number;
  /** reaching the actinides and fissioning */
  fis: number;
}

export function floodShares(R: number): FloodShares {
  const act = sig((R - 150) / 15);
  const fisTurn = sig((R - 230) / 20);
  return { p2: sig((R - 45) / 8), p3: sig((R - 110) / 12), act: act * (1 - fisTurn), fis: act * fisTurn };
}

/** Actinide yield per unit of flood matter for a freeze at time t. */
export function actYield(k: RemnantKind, t: number): number {
  return floodShares(floodR(k, t)).act * FLOOD_MODEL[k].mass;
}

/** Freeze time with the best actinide yield (what the Freeze-out Controller picks). */
export function bestFreeze(k: RemnantKind): number {
  let best = FLOOD_T, y = -1;
  for (let t = 0.1; t <= FLOOD_T + 1e-9; t += 0.1) {
    const v = actYield(k, t);
    if (v > y + 1e-12) { y = v; best = t; }
  }
  return Math.round(best * 10) / 10;
}

/** R a nucleus of mass A needs to be reached before freeze-out (the r-path climbs with R). */
export function rNeed(a: number): number {
  return Math.max(5, (a - 60) * 0.75);
}

/** Actinide-scale matter in a flood, for a supernova paying `rm` Remnant Mass. */
export const FLOOD_ATOMS = 3e19;
/** Share of the supernova's Stardust that full fission pays back. */
export const FISSION_DUST = 0.5;

export interface FloodResult {
  t: number;
  R: number;
  shares: FloodShares;
  /** actinide atoms made, by parent */
  made: Record<string, number>;
  /** total actinide atoms */
  total: number;
  /** Stardust from fission */
  dust: number;
  /** r-only isotopes charted for the first time */
  charted: string[];
}

/** Call freeze-out: turn the flood's matter into actinides, r-only isotopes and fission. */
export function freezeFlood(s: GameState, t?: number): FloodResult | null {
  const f = s.flood;
  if (!f) return null;
  const at = Math.max(0, Math.min(FLOOD_T, t ?? f.t));
  const R = floodR(f.k, at);
  const sh = floodShares(R);
  const model = FLOOD_MODEL[f.k];
  const total = f.atoms * sh.act * model.mass;
  const wsum = PARENTS.reduce((a, p) => a + PARENT_DEFS[p].make, 0);
  const made: Record<string, number> = {};
  for (const p of PARENTS) {
    const n = (total * PARENT_DEFS[p].make) / wsum;
    s.act[p] += n;
    made[p] = n;
  }
  s.oklo.top = Math.max(s.oklo.top, s.act.u235);
  const m = computeMods(s);
  const dust = Math.floor(f.dust * FISSION_DUST * sh.fis * model.mass * m.fission);
  if (dust > 0) {
    s.stardust += dust;
    s.totalStardust += dust;
    s.dustSinceNova += dust;
  }
  const charted: string[] = [];
  for (const r of R_ONLY) {
    if (rNeed(r.a) <= R && !s.rcharted.includes(r.iso)) {
      s.rcharted.push(r.iso);
      charted.push(r.iso);
    }
  }
  s.flood = null;
  return { t: at, R, shares: sh, made, total, dust, charted };
}

/** Advance a pending flood on the sim clock; it freezes by itself at the end, or at the best moment once automated. */
export function floodTick(s: GameState, dt: number): FloodResult | null {
  const f = s.flood;
  if (!f || !f.on) return null;
  f.t += dt;
  if (featureOpen(s, 'freezeout') && f.t >= bestFreeze(f.k)) return freezeFlood(s, bestFreeze(f.k));
  if (f.t >= FLOOD_T) return freezeFlood(s, FLOOD_T);
  return null;
}

/** Energy ×1.01 per r-only isotope charted. */
export function rChartMult(s: GameState): number {
  return Math.pow(1.01, s.rcharted.length);
}
