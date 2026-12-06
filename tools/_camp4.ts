// Phase 4 campaign: play on from a save, logging events live (with absolute hours) and
// checkpointing the state every few hours so a long run can be resumed or inspected.
// usage: LIVE=1 tsx tools/_camp4.ts <save.json> <hours> <outdir> [every=5]
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'fs';
import { computeMods } from '../src/core/rules';
import { DAUGHTERS } from '../src/data/actinides';
import { migrate } from '../src/core/save';
import { simulate } from './bot';
const from = migrate(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const hours = Number(process.argv[3] ?? 150);
const out = process.argv[4] ?? '.';
const every = Number(process.argv[5] ?? 5);
mkdirSync(out, { recursive: true });
const base = (from.totalTime ?? 0) / 3600;
console.log(`start at ${base.toFixed(1)} h, ${from.discovered.length} found, collapses ${from.collapses}, supernovae ${from.supernovae ?? 0}`);
const r = simulate({
  from, hours, multi: true, quiet: true,
  // the instantaneous value each daughter's bar would record (chain × assay), sampled every minute,
  // so the discovery thresholds can be fitted offline
  onMinute: (t, s) => {
    if (!s.supernovae) return;
    const m = computeMods(s);
    appendFileSync(`${out}/bars.csv`, [(base + t / 3600).toFixed(3), s.supernovae, m.assay.toFixed(2), ...DAUGHTERS.map((d) => ((s.chain[d.sym] ?? 0) * m.assay).toExponential(3)), s.discovered.length].join(',') + '\n');
  },
  onHour: (t, s) => {
    const h = Math.round(base + t / 3600);
    if ((t / 3600) % every === 0) writeFileSync(`${out}/h${h}.json`, JSON.stringify(s));
    if (t / 3600 % 1 === 0) console.log(`  [${h} h] last ${s.discovered[s.discovered.length - 1]} n=${s.discovered.length} col ${s.collapses} sn ${s.supernovae ?? 0} RM ${s.totalRemnantMass ?? 0}`);
  },
});
console.log(Object.entries(r.found).map(([k, t]) => `${k} @ ${(base + t / 3600).toFixed(1)} h`).join('\n'));
