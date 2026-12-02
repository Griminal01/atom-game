import LZString from 'lz-string';
import { computeMods } from './rules';
import { emptyResult, tick, type TickResult } from './sim';
import { newGame, SAVE_VERSION, type GameState } from './state';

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
export function migrate(raw: Partial<GameState>): GameState {
  const fresh = newGame();
  const s = { ...fresh, ...raw } as GameState;
  s.stocks = { ...fresh.stocks, ...raw.stocks };
  s.channels = { ...fresh.channels, ...raw.channels };
  s.settings = { ...fresh.settings, ...raw.settings };
  s.stats = { ...fresh.stats, ...raw.stats };
  s.made = { ...raw.made };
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
  const away = (now - s.lastSeen) / 1000;
  s.lastSeen = now;
  if (away < 30) return null;
  const cap = computeMods(s).offlineCapH * 3600;
  const seconds = Math.min(away, cap);
  const steps = Math.min(2000, Math.ceil(seconds));
  const dt = seconds / steps;
  const total = emptyResult();
  for (let i = 0; i < steps; i++) {
    const r = tick(s, dt, { offline: true });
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
