/**
 * Phase 4: decay chains. The actinide parents a Neutron Flood leaves behind decay through their
 * real series; each daughter grows in toward secular equilibrium on a compressed game clock.
 *
 * Everything here is closed-form per step (exponential approach and exponential decay), so
 * offline catch-up in coarse steps matches live play.
 */
import { ACTINIDE_ORDER, DAUGHTERS, PARENTS, PARENT_DEFS, ratio, type Parent } from '../data/actinides';
import { featureOpen } from '../data/ladder';
import type { Mods } from './mods';
import type { GameState } from './state';

/** Atoms of each daughter at secular equilibrium with the parents held now. */
export function equilibrium(s: GameState, sym: string): number {
  const d = DAUGHTERS.find((x) => x.sym === sym);
  if (!d) return 0;
  let n = 0;
  for (const r of d.routes) n += ratio(r) * s.act[r.parent];
  return n;
}

/** Share of a daughter's equilibrium coming down each route right now (for the Chains view). */
export function routeShares(s: GameState, sym: string): { iso: string; parent: Parent; n: number }[] {
  const d = DAUGHTERS.find((x) => x.sym === sym);
  if (!d) return [];
  return d.routes.map((r) => ({ iso: r.iso, parent: r.parent, n: ratio(r) * s.act[r.parent] }));
}

/** Total uranium (both isotopes) and thorium held: what their discovery bars count. */
export function parentBars(s: GameState): { Th: number; U: number } {
  return { Th: s.act.th232, U: s.act.u238 + s.act.u235 };
}

/**
 * The element a daughter's discovery bar waits on: a chemist can't pick an element out of the mix
 * before they know the one above it (Perey found francium in 1939 while purifying actinium).
 */
export function barAfter(sym: string): string | null {
  const i = ACTINIDE_ORDER.indexOf(sym);
  return i > 0 ? ACTINIDE_ORDER[i - 1] : null;
}

/** Whether a daughter's discovery bar is counting yet (the element before it is found). */
export function barCounting(s: GameState, sym: string): boolean {
  const prev = barAfter(sym);
  return !prev || s.discovered.includes(prev);
}

/** Decay constant of a parent on the game clock (0 for the long-lived ones). */
function lambda(p: Parent): number {
  const h = PARENT_DEFS[p].gameHalf;
  return h ? Math.LN2 / h : 0;
}

/**
 * Share of a target term that a daughter (ingrowth rate k) picks up over dt when the term itself
 * decays at rate λ: the exact solution of dN/dt = k·(T₀e^(−λt) − N) with N₀ = 0, over T₀.
 */
function ingrowShare(k: number, l: number, dt: number): number {
  const ek = Math.exp(-k * dt);
  if (l === 0) return -Math.expm1(-k * dt);
  if (Math.abs(k - l) < 1e-12 * Math.max(k, l)) return k * dt * ek;
  return (k / (k - l)) * (Math.exp(-l * dt) - ek);
}

/**
 * Where a daughter is after dt, starting from `now`, with the parent stocks `a0` held at the start
 * of the step. Neptunium (and plutonium and curium, which also feed thorium and uranium-235) decay
 * during the step, so each parent's share of the target is integrated exactly: any step size gives
 * the same answer.
 */
function ingrow(sym: string, now: number, a0: Record<Parent, number>, k: number, dt: number): number {
  const d = DAUGHTER_BY.get(sym)!;
  let n = now * Math.exp(-k * dt);
  for (const r of d.routes) {
    const c = ratio(r);
    n += c * a0[r.parent] * ingrowShare(k, lambda(r.parent), dt);
    // extinct parents that decay into this route's parent add to it as they go
    for (const q of PARENTS) {
      if (PARENT_DEFS[q].into !== r.parent || a0[q] <= 0) continue;
      n += c * a0[q] * (ingrowShare(k, 0, dt) - ingrowShare(k, lambda(q), dt));
    }
  }
  return n;
}

const DAUGHTER_BY = new Map(DAUGHTERS.map((d) => [d.sym, d]));

/** One step of the chains: extinct parents decay, daughters grow in, bars record their peak. */
export function chainTick(s: GameState, dt: number, m: Mods): void {
  const a = s.act;
  const a0 = { ...a };
  // extinct radionuclides decay on the game clock, some into a long-lived parent
  for (const p of PARENTS) {
    const def = PARENT_DEFS[p];
    if (!def.gameHalf || a[p] <= 0) continue;
    const d = a[p] * -Math.expm1((-Math.LN2 * dt) / def.gameHalf);
    a[p] -= d;
    if (a[p] < 1) a[p] = 0;
    if (def.into) a[def.into] += d;
  }
  const bars = parentBars(s);
  s.made.Th = Math.max(s.made.Th ?? 0, bars.Th);
  s.made.U = Math.max(s.made.U ?? 0, bars.U);
  s.oklo.top = Math.max(s.oklo.top, s.act.u235);
  for (const d of DAUGHTERS) {
    const now = s.chain[d.sym] ?? 0;
    const next = ingrow(d.sym, now, a0, m.ingrowth / d.tau, dt);
    if (now <= 0 && next <= 0) continue;
    s.chain[d.sym] = next < 1e-30 ? 0 : next;
    // the bar counts the most ever present at once, so burning U-235 or losing Np never empties it;
    // it starts once the element before it is found, so the daughters turn up one by one
    if (barCounting(s, d.sym)) s.made[d.sym] = Math.max(s.made[d.sym] ?? 0, next * m.assay);
  }
}

/** Seconds per year, for heat in physical-ish units. */
const GY = 1e9;

/** Decay heat of the actinide stocks: MeV per parent decay over half-life (Gy), summed. */
export function chainHeat(s: GameState): number {
  let h = 0;
  for (const p of PARENTS) {
    const def = PARENT_DEFS[p];
    if (s.act[p] > 0) h += (s.act[p] * def.q * Math.LN2) / (def.half / GY);
  }
  return h;
}

/** Permanent energy multiplier from chain decay heat (never fades, never resets). */
export function chainMult(s: GameState, m: Mods): number {
  const h = chainHeat(s);
  return h > 0 ? 1 + m.chainHeat * Math.log10(1 + h) : 1;
}

export function chainsOpen(s: GameState): boolean {
  return featureOpen(s, 'chains');
}
