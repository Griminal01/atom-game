// Phase 4 campaign: from a Po-era save, play on through supernovae and report the actinide pacing
import { readFileSync, writeFileSync } from 'fs';
import { migrate } from '../src/core/save';
import { simulate } from './bot';
const from = migrate(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const hours = Number(process.argv[3] ?? 150);
const base = from.totalTime ?? 0;
const at = Math.floor(hours * 3600) - 1;
const r = simulate({ from, hours, multi: true, quiet: true, snapshotAt: [at] });
console.log(`start offset ${(base / 3600).toFixed(1)} h`);
console.log(r.log.filter((l) => /discovered|COLLAPSE|SUPERNOVA|FREEZE/.test(l)).join('\n'));
if (process.argv[4]) writeFileSync(process.argv[4], JSON.stringify(r.snapshots[at]));
