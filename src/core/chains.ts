/**
 * Phase 4: decay chains. The actinide parents a Neutron Flood leaves behind decay through their
 * real series; each daughter grows in toward secular equilibrium on a compressed game clock.
 *
 * Everything here is closed-form per step (exponential approach and exponential decay), so
 * offline catch-up in coarse steps matches live play.
 */
import { DAUGHTERS, PARENTS, PARENT_DEFS, ratio, type Parent } from '../data/actinides';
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

/** One step of the chains: extinct parents decay, daughters grow in, bars record their peak. */
export function chainTick(s: GameState, dt: number, m: Mods): void {
  const a = s.act;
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
    const target = equilibrium(s, d.sym);
    const now = s.chain[d.sym] ?? 0;
    if (target <= 0 && now <= 0) continue;
    const next = now + (target - now) * -Math.expm1((-dt * m.ingrowth) / d.tau);
    s.chain[d.sym] = next < 1e-30 ? 0 : next;
    // the bar counts the most ever present at once, so burning U-235 or losing Np never empties it
    s.made[d.sym] = Math.max(s.made[d.sym] ?? 0, next * m.assay);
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
