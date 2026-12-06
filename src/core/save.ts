import LZString from 'lz-string';
import { STAR_BY_ID, defaultStar } from '../data/stars';
import { COMP_BY_ID } from '../data/components';
import { computeMods } from './rules';
import { step } from './auto';
import { emptyResult, type TickResult } from './sim';
import { freshActinides, PARENTS } from '../data/actinides';
import { freshSpro, newGame, SAVE_VERSION, type GameState } from './state';
import { TUT_DONE } from './tutorial';

export function serialize(s: GameState): string {
  return LZString.compressToBase64(JSON.stringify(s));
}

export function deserialize(str: string): GameState | null {
  try {
    const json = LZString.decompressFromBase64(str.trim());
    if (!json) return null;
    return migrate(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Fill any fields missing from older saves with fresh defaults. */
/**
 * Structural migrations, keyed by the version they upgrade FROM. Add a step
 * here (and bump SAVE_VERSION) whenever a field changes meaning or shape.
 */
const MIGRATIONS: Record<number, (raw: Record<string, unknown>) => void> = {
  // 1: (raw) => { ... } — first entry lands with Phase 2
};

/** Keeps only finite, non-negative numbers: a NaN or Infinity in a save would spread through every rate. */
function counts<T extends Record<string, unknown>>(m: T | undefined, positive = false): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(m ?? {})) if (typeof v === 'number' && Number.isFinite(v) && (positive ? v > 0 : v >= 0)) out[k] = v;
  return out as T;
}

/** A field that should be a number but isn't finite falls back to the fresh game's value. */
function finiteFrom<T extends object>(target: T, fresh: T): void {
  const t = target as Record<string, unknown>;
  for (const [k, v] of Object.entries(fresh)) if (typeof v === 'number' && !(typeof t[k] === 'number' && Number.isFinite(t[k]))) t[k] = v;
}

export function migrate(raw: Partial<GameState>): GameState {
  for (let v = raw.v ?? 1; v < SAVE_VERSION; v++) MIGRATIONS[v]?.(raw as Record<string, unknown>);
  const fresh = newGame();
  const s = { ...fresh, ...raw } as GameState;
  if (raw.tut === undefined) s.tut = TUT_DONE; // saves from before the guided start skip it
  if (s.discovered.includes('Ne')) s.rings = Math.max(s.rings, 2);
  if (!STAR_BY_ID[raw.star ?? '']) s.star = defaultStar(s.collapses); // saves from before star classes
  finiteFrom(s, fresh);
  s.stocks = { ...fresh.stocks, ...counts(raw.stocks) };
  s.channels = { ...fresh.channels, ...counts(raw.channels) };
  s.settings = { ...fresh.settings, ...raw.settings };
  s.stats = { ...fresh.stats, ...raw.stats };
  finiteFrom(s.stats, fresh.stats);
  s.pid = { ...fresh.pid, ...raw.pid };
  if (!Number.isFinite(s.orbit)) s.orbit = 0;
  s.made = counts(raw.made);
  s.refine = { ...raw.refine };
  s.expDone = { ...raw.expDone };
  s.achievements = [...(raw.achievements ?? [])];
  s.explained = Array.isArray(raw.explained) ? raw.explained.filter((x) => typeof x === 'string') : [];
  s.daily = { ...fresh.daily, ...raw.daily };
  s.lab = raw.lab ? { ...raw.lab, main: migrate(raw.lab.main) } : null;
  // Phase 3: a save that already found iron gets its Phase 3 rungs from its next collapse
  if (raw.ironAt === undefined) s.ironAt = s.discovered.includes('Fe') ? s.collapses : -1;
  const sp = freshSpro();
  s.spro = { ...sp, ...raw.spro };
  for (const k of ['x', 'w'] as const) {
    const a = raw.spro?.[k];
    s.spro[k] = sp[k].map((_, i) => (a && Number.isFinite(a[i]) ? a[i] : 0));
  }
  s.hot = counts(raw.hot, true);
  s.bmade = counts(raw.bmade);
  if (!Number.isFinite(s.metal)) s.metal = 0;
  // Phase 4: Remnant Mass for the first supernova is made from all the Stardust earned so far
  if (raw.dustSinceNova === undefined) s.dustSinceNova = s.totalStardust;
  const act = freshActinides();
  for (const p of PARENTS) { const v = raw.act?.[p]; act[p] = typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0; }
  s.act = act;
  s.chain = counts(raw.chain);
  s.rperks = counts(raw.rperks);
  s.remnants = Array.isArray(raw.remnants) ? raw.remnants.filter((r) => r && (r.k === 'ns' || r.k === 'bh')).map((r) => ({ ...r })) : [];
  s.rcharted = Array.isArray(raw.rcharted) ? raw.rcharted.filter((x) => typeof x === 'string') : [];
  s.flood = raw.flood && (raw.flood.k === 'ns' || raw.flood.k === 'bh') && Number.isFinite(raw.flood.t) && Number.isFinite(raw.flood.atoms) ? { ...raw.flood, on: !!raw.flood.on, dust: Number.isFinite(raw.flood.dust) ? raw.flood.dust : 0 } : null;
  s.oklo = { ...fresh.oklo, ...raw.oklo };
  finiteFrom(s.oklo, fresh.oklo);
  s.oklo.reserve = Math.max(0, Math.min(1, s.oklo.reserve));
  s.rodPid = { ...fresh.rodPid, ...raw.rodPid };
  finiteFrom(s.rodPid, fresh.rodPid);
  // rings can grow between versions: pad with empty slots, never drop built ones
  s.slots = [...(raw.slots ?? fresh.slots)];
  while (s.slots.length < fresh.slots.length) s.slots.push(null);
  // John Adams's blueprint: keep only well-formed parts, padded like the ring
  s.blueprint = Array.isArray(raw.blueprint)
    ? fresh.slots.map((_, i) => {
      const b = raw.blueprint![i];
      return b && COMP_BY_ID[b.t] && Number.isFinite(b.l) && b.l >= 1 ? { t: b.t, l: Math.floor(b.l) } : null;
    })
    : null;
  s.rebuild = !!raw.rebuild && !!s.blueprint;
  s.v = SAVE_VERSION;
  return s;
}

export interface OfflineReport {
  seconds: number;
  capped: boolean;
  result: TickResult;
}

/** Catch up time spent away, using the same tick as live play in coarse steps. */
export function applyOffline(s: GameState, now = Date.now()): OfflineReport | null {
  // the main run keeps burning behind an experiment; a Daily only runs while you watch
  const main = s.lab ? applyOffline(s.lab.main, now) : null;
  if (s.lab?.kind === 'daily') { s.lastSeen = now; return main; }
  const away = (now - s.lastSeen) / 1000;
  s.lastSeen = now;
  if (away < 30) return main;
  const cap = computeMods(s).offlineCapH * 3600;
  const seconds = Math.min(away, cap);
  const steps = Math.min(2000, Math.ceil(seconds));
  const dt = seconds / steps;
  const total = emptyResult();
  for (let i = 0; i < steps; i++) {
    const r = step(s, dt, { offline: true });
    total.energy += r.energy;
    total.data += r.data;
    for (const k in r.reactions) {
      const id = k as keyof typeof r.reactions;
      total.reactions[id] = (total.reactions[id] ?? 0) + r.reactions[id]!;
    }
    total.events.push(...r.events);
  }
  // quenches can't trip while away
  for (const sl of s.slots) if (sl) sl.q = 0;
  return { seconds, capped: away > cap, result: total };
}
