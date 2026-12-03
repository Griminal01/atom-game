// long campaign that also saves the final state, for tuning the iron-core era
import { writeFileSync } from 'fs';
import { simulate } from './bot';
const hours = Number(process.argv[2] ?? 66);
const at = Math.floor(hours * 3600) - 1;
const r = simulate({ hours, multi: true, quiet: true, snapshotAt: [at] });
console.log(r.log.filter((l) => /discovered|COLLAPSE/.test(l)).join('\n'));
writeFileSync(process.argv[3], JSON.stringify(r.snapshots[at]));
