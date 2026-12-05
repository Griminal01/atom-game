/** Quick first-run pacing: `npx tsx tools/pace1.ts` */
import { simulate } from './bot';
import { fmtTime } from '../src/core/format';
const r = simulate({ hours: Number(process.env.H ?? 2.6), collapseAfter: 2 * 3600 });
console.log(Object.entries(r.found).map(([k, v]) => `${k} ${fmtTime(v)}`).join(' · '), '| collapse', r.collapse && fmtTime(r.collapse.t), r.collapse?.gain);
