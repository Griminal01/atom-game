/**
 * John Adams, the collider engineer (data/scientists). He keeps a blueprint of the ring
 * as it stood at the last collapse, rebuilds it as energy comes in, and surveys the ring
 * for a better arrangement. Everything he places is paid for at the normal price, so he
 * saves taps, never energy.
 */
import { COMP_BY_ID, RINGS, ringOf, type CompType } from '../data/components';
import { sandbox, runRate } from './advisor';
import { moveComponent, placeComponent } from './actions';
import type { Mods } from './mods';
import { colliderStats, computeMods, placeCost } from './rules';
import type { BlueprintSlot, GameState } from './state';

/** Levels John Adams can be trained to, and what each one adds. */
export const ENGINEER_MAX = 3;
/** A rebuild spends at most this share of the energy on hand on one part. */
export const REBUILD_SPEND = 0.5;
/** A rebuild places a non-cryo part only if heat stays under this share of cooling. */
const REBUILD_HEAT = 0.95;
/** A survey move must be worth at least this much (in its score) to be suggested. */
const SURVEY_MIN = 0.005;

/** The ring as it stands, as a blueprint. */
export function snapshot(s: GameState): (BlueprintSlot | null)[] {
  return s.slots.map((sl) => (sl ? { t: sl.t, l: sl.l } : null));
}

/** Remember the ring: at each collapse, or when the player saves it by hand. */
export function recordBlueprint(s: GameState): void {
  if (s.slots.some((x) => x)) s.blueprint = snapshot(s);
}

const open = (s: GameState, i: number) => { const r = ringOf(i); return r >= 0 && r < s.rings; };

export interface RebuildPlan {
  /** blueprint parts not yet standing where the blueprint has them (on rings that are open) */
  missing: number[];
  /** parts the blueprint has, in total, on open rings */
  total: number;
}

export function rebuildPlan(s: GameState): RebuildPlan {
  const bp = s.blueprint;
  if (!bp) return { missing: [], total: 0 };
  const missing: number[] = [];
  let total = 0;
  bp.forEach((b, i) => {
    if (!b || !open(s, i)) return;
    total++;
    if (s.slots[i]?.t !== b.t) missing.push(i);
  });
  return { missing, total };
}

/**
 * Parts already built but in the wrong slot (the starting dipole and RF cavity, mostly)
 * move to where the blueprint wants them. Moving is free. Returns moves made.
 */
function sortParts(s: GameState): number {
  const bp = s.blueprint!;
  let moves = 0;
  for (let i = 0; i < bp.length; i++) {
    const want = bp[i];
    if (!want || !open(s, i) || s.slots[i]?.t === want.t) continue;
    // a part of the wanted type that isn't where the blueprint wants it, nearest ring first
    let from = -1;
    for (let j = 0; j < s.slots.length; j++) {
      const sl = s.slots[j];
      if (j === i || !sl || sl.t !== want.t || sl.q > s.time || bp[j]?.t === sl.t) continue;
      if (from < 0 || (ringOf(j) === ringOf(i) && ringOf(from) !== ringOf(i))) from = j;
    }
    if (from >= 0 && moveComponent(s, from, i)) moves++;
  }
  return moves;
}

/**
 * One rebuild pass: sort the parts already standing, then place the cheapest missing
 * part the energy allows (a cryo plant first if the next part would overheat the ring).
 * Ends the rebuild once every blueprint part on an open ring is in place.
 * Returns parts placed.
 */
export function rebuildStep(s: GameState, m: Mods): number {
  if (!s.rebuild || !s.blueprint || m.engineer < 1) return 0;
  sortParts(s);
  let placed = 0;
  for (let k = 0; k < 6; k++) {
    const { missing } = rebuildPlan(s);
    const todo = missing.filter((i) => !s.slots[i]);
    if (!missing.length) { s.rebuild = false; break; }
    if (!todo.length) { s.rebuild = false; break; } // the rest hold other parts: the player's call
    const cost = (i: number) => placeCost(s, s.blueprint![i]!.t, m, ringOf(i));
    todo.sort((a, b) => cost(a) - cost(b));
    let next = todo[0];
    if (s.blueprint[next]!.t !== 'cryo') {
      // would it overheat the ring? then a missing cryo plant goes first
      s.slots[next] = { t: s.blueprint[next]!.t, l: 1, q: 0 };
      const hot = colliderStats(s, m).ratio > REBUILD_HEAT;
      s.slots[next] = null;
      const cryo = todo.find((i) => s.blueprint![i]!.t === 'cryo');
      if (hot && cryo !== undefined) next = cryo;
    }
    if (cost(next) > s.energy * REBUILD_SPEND) break;
    if (!placeComponent(s, next, s.blueprint[next]!.t)) break;
    placed++;
  }
  return placed;
}

/** Start (or stop) rebuilding the blueprint. */
export function setRebuild(s: GameState, on: boolean): boolean {
  if (on && (!s.blueprint || computeMods(s).engineer < 1)) return false;
  s.rebuild = on && rebuildPlan(s).missing.length > 0;
  return s.rebuild;
}

// ------------------------------------------------------------------ survey

export interface Suggestion {
  from: number;
  to: number;
  /** what moves: the part in `from` (and, for a swap, the part in `to` goes back the other way) */
  t: CompType;
  swap: CompType | null;
  /** energy and Data per second, before and after */
  e0: number; e1: number;
  d0: number; d1: number;
  score: number;
}

interface Rates { e: number; d: number }

function rates(s: GameState): Rates {
  const sb = sandbox(s);
  const e = runRate(sb, undefined).e;
  return { e, d: colliderStats(s, computeMods(s)).dataRate };
}

const score = (a: Rates, b: Rates) =>
  Math.log(Math.max(b.e, 1e-30) / Math.max(a.e, 1e-30)) + 0.5 * Math.log(Math.max(b.d, 1e-30) / Math.max(a.d, 1e-30));

/**
 * The single move or swap of two slots that most improves the ring: energy counts
 * fully, Data half. Cheap collider maths narrows the field, then the best few are run
 * through the reactor briefly, as the Reactor advisor does. Moves are free, so a
 * suggestion costs nothing to apply.
 */
export function survey(s: GameState): Suggestion | null {
  const m = computeMods(s);
  const c0 = colliderStats(s, m);
  const k0 = { beam: c0.beam, lumi: c0.lumi * c0.eff, d: c0.dataRate };
  const cands: { i: number; j: number; hint: number }[] = [];
  const n = s.slots.length;
  for (let i = 0; i < n; i++) {
    if (!open(s, i)) continue;
    for (let j = i + 1; j < n; j++) {
      if (!open(s, j)) continue;
      const a = s.slots[i], b = s.slots[j];
      if ((!a && !b) || (a && b && a.t === b.t && a.l === b.l)) continue;
      if ((a && a.q > s.time) || (b && b.q > s.time)) continue;
      s.slots[i] = b; s.slots[j] = a;
      const c = colliderStats(s, m);
      s.slots[i] = a; s.slots[j] = b;
      const k = { beam: c.beam, lumi: c.lumi * c.eff, d: c.dataRate };
      // nothing the reactor or the lab feels got better: skip
      const up = (x: number, y: number) => x > y * (1 + 1e-4);
      if (!up(k.beam, k0.beam) && !up(k.lumi, k0.lumi) && !up(k.d, k0.d)) continue;
      const hint = Math.log((k.beam + 1e-30) / (k0.beam + 1e-30)) + Math.log((k.lumi + 1e-30) / (k0.lumi + 1e-30)) + 0.5 * Math.log((k.d + 1e-30) / (k0.d + 1e-30));
      cands.push({ i, j, hint });
    }
  }
  if (!cands.length) return null;
  cands.sort((x, y) => y.hint - x.hint);
  const base = rates(s);
  let best: Suggestion | null = null;
  for (const { i, j } of cands.slice(0, 10)) {
    const sb = sandbox(s);
    const a = sb.slots[i], b = sb.slots[j];
    sb.slots[i] = b; sb.slots[j] = a;
    const r = rates(sb);
    const sc = score(base, r);
    if (sc > SURVEY_MIN && (!best || sc > best.score)) {
      // phrase it as moving the part that exists (into the empty slot, if there is one)
      const [from, to] = a ? [i, j] : [j, i];
      best = { from, to, t: s.slots[from]!.t, swap: s.slots[to]?.t ?? null, e0: base.e, e1: r.e, d0: base.d, d1: r.d, score: sc };
    }
  }
  return best;
}

/** Apply a suggestion (a free move). */
export function applySuggestion(s: GameState, g: Suggestion): boolean {
  if (s.slots[g.from]?.t !== g.t || (s.slots[g.to]?.t ?? null) !== g.swap) return false;
  return moveComponent(s, g.from, g.to);
}

/** John Adams Lv 3: apply survey moves until none is worth making. Returns moves made. */
export function optimise(s: GameState, max = 12): number {
  if (computeMods(s).engineer < 3) return 0;
  let n = 0;
  for (; n < max; n++) {
    const g = survey(s);
    if (!g || !applySuggestion(s, g)) break;
  }
  return n;
}

/** Short name of a part, for suggestions. */
export const partName = (t: CompType) => COMP_BY_ID[t].name;
/** 1-based slot number within its ring, and the ring's name when there are two. */
export function slotLabel(s: GameState, i: number): string {
  const r = RINGS[Math.max(0, ringOf(i))];
  return `${s.rings > 1 ? `${r.name} slot` : 'slot'} ${i - r.start + 1}`;
}
