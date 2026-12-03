// snapshots of a campaign resumed from a saved state: npx tsx tools/_snapfrom.ts <from.json> <outdir> <t1> <t2>...
import { readFileSync, writeFileSync } from 'fs';
import { migrate } from '../src/core/save';
import { simulate } from './bot';
const from = migrate(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const at = process.argv.slice(4).map(Number);
const r = simulate({ from, hours: Math.max(...at) / 3600 + 0.01, multi: true, quiet: true, snapshotAt: at });
console.log(r.log.filter((l) => /discovered|COLLAPSE/.test(l)).join('\n'));
for (const t of at) writeFileSync(`${process.argv[3]}/f${t}.json`, JSON.stringify(r.snapshots[t]));
