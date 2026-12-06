// Fit the Phase 4 daughter thresholds to the pacing table from a campaign's per-minute bar samples
// (tools/_camp4.ts writes bars.csv). Each bar counts once the element before it is found, and records
// its running peak; a threshold set just under the peak reached by the target hour lands the find
// at the moment that peak was set.
// usage: tsx tools/_fit4.ts <bars.csv> [Pa=235 Ra=255 ...]
import { readFileSync } from 'fs';
import { ACTINIDE_AT } from '../src/data/actinides';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').slice(1).map((l) => l.split(',').map(Number));
const SYMS = ['Pa', 'Ra', 'Ac', 'Rn', 'Fr', 'At'];
const target: Record<string, number> = { Pa: 235, Ra: 255, Ac: 275, Rn: 295, Fr: 315, At: 340 };
for (const a of process.argv.slice(3)) { const [k, v] = a.split('='); target[k] = Number(v); }
const col = (sym: string) => 3 + SYMS.indexOf(sym);

function replay(th: Record<string, number>): Record<string, number> {
  const found: Record<string, number> = {};
  let from = rows[0][0];
  for (const sym of SYMS) {
    let peak = 0;
    const hit = rows.find((r) => r[0] >= from && (peak = Math.max(peak, r[col(sym)])) >= th[sym]);
    if (!hit) break;
    found[sym] = hit[0];
    from = hit[0];
  }
  return found;
}

const fit: Record<string, number> = {};
let from = rows[0][0];
for (const sym of SYMS) {
  let peak = 0, at = from;
  for (const r of rows) if (r[0] >= from && r[0] <= target[sym] && r[col(sym)] > peak) { peak = r[col(sym)]; at = r[0]; }
  fit[sym] = Number((peak * 0.98).toPrecision(2));
  from = at;
}
const now = replay(ACTINIDE_AT);
const got = replay(fit);
console.log('sym  target   current-thr  found@     fitted-thr  found@');
for (const sym of SYMS) console.log(sym.padEnd(4), String(target[sym]).padStart(6), ACTINIDE_AT[sym].toExponential(1).padStart(12), (now[sym]?.toFixed(1) ?? '—').padStart(8), fit[sym].toExponential(1).padStart(12), (got[sym]?.toFixed(1) ?? '—').padStart(8));
console.log('supernovae at', [...new Set(rows.map((r) => r[1]))].map((n) => rows.find((r) => r[1] === n)![0].toFixed(1)).join(', '));
