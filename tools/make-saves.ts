/**
 * Writes realistic save files at key points of a bot playthrough, for UI
 * review: `npx tsx tools/make-saves.ts <outDir>`.
 * Load one in the browser with localStorage['nucleosynth.save.v1'] = <file contents>.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { serialize } from '../src/core/save';
import { simulate } from './bot';

const out = process.argv[2] ?? 'saves';
const points: Record<string, number> = { early: 120, he: 260, carbon: 1200, cno: 2700, oxygen: 6000, collapsed: 8400 };
const r = simulate({ hours: 2.4, snapshotAt: Object.values(points), collapseAfter: 7800 });
mkdirSync(out, { recursive: true });
for (const [name, t] of Object.entries(points)) {
  const s = r.snapshots[t];
  if (!s) continue;
  s.seenIntro = true;
  s.lastSeen = Date.now() + 1e10; // no offline catch-up when loaded for review
  writeFileSync(`${out}/${name}.txt`, serialize(s));
  console.log(name, t, 'found', s.discovered.join(','), 'collapses', s.collapses);
}
