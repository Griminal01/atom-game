// long campaign that also saves the final state, for tuning the iron-core era
import { writeFileSync } from 'fs';
import { readFileSync } from 'fs';
import { migrate } from '../src/core/save';
import { simulate } from './bot';
const hours = Number(process.argv[2] ?? 66);
const at = Math.floor(hours * 3600) - 1;
const from = process.argv[4] ? migrate(JSON.parse(readFileSync(process.argv[4], 'utf8'))) : undefined;
const r = simulate({ from, hours, multi: true, quiet: true, snapshotAt: [at] });
console.log(r.log.filter((l) => /discovered|COLLAPSE/.test(l)).join('\n'));
writeFileSync(process.argv[3], JSON.stringify(r.snapshots[at]));
