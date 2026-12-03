import { deserialize, serialize } from '../core/save';
import type { GameState } from '../core/state';

const KEY = 'nucleosynth.save.v1';
const BACKUP = 'nucleosynth.save.backup';

export function loadGame(): GameState | null {
  for (const k of [KEY, BACKUP]) {
    const raw = localStorage.getItem(k);
    const s = raw ? deserialize(raw) : null;
    if (s) return s;
  }
  return null;
}

export function saveGame(s: GameState): void {
  s.lastSeen = Date.now();
  const data = serialize(s);
  try {
    const prev = localStorage.getItem(KEY);
    if (prev) localStorage.setItem(BACKUP, prev);
    localStorage.setItem(KEY, data);
  } catch {
    /* storage full or private mode */
  }
}

export function wipeGame(): void {
  localStorage.removeItem(KEY);
  localStorage.removeItem(BACKUP);
}
