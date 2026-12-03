import { simulate } from './bot';
import { writeFileSync } from 'fs';
const at = process.argv.slice(3).map(Number);
const r = simulate({ hours: Math.max(...at) / 3600 + 0.01, multi: true, quiet: true, snapshotAt: at });
for (const t of at) writeFileSync(`${process.argv[2]}/s${t}.json`, JSON.stringify(r.snapshots[t]));
console.log('saved', Object.keys(r.snapshots));
