import { deserialize, serialize } from '../core/save';
import type { GameState } from '../core/state';

const KEY = 'nucleosynth.save.v1';
const BACKUP = 'nucleosynth.save.backup';

export function loadGame(): GameState | null {
  const raw = localStorage.getItem(KEY) ?? localStorage.getItem(BACKUP);
  if (!raw) return null;
  return deserialize(raw);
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
