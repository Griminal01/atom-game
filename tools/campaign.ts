/** Multi-run pacing: `npx tsx tools/campaign.ts [hours]` plays many collapses and reports when each element is first found. */
import { simulate } from './bot';
import { fmtTime } from '../src/core/format';
const hours = Number(process.argv[2] ?? 24);
const r = simulate({ hours, multi: true, quiet: true, active: process.argv.includes('active') });
console.log(r.log.filter((l) => /discovered|COLLAPSE/.test(l)).join('\n'));
console.log('first finds:', Object.entries(r.found).map(([k, v]) => `${k} ${fmtTime(v)}`).join(' · '));
