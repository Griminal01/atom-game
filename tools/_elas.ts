import { readFileSync } from 'fs';
import { migrate } from '../src/core/save';
import { channelCost, computeMods, upgradeCost } from '../src/core/rules';
import { tick } from '../src/core/sim';
import type { GameState } from '../src/core/state';
const s0 = migrate(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const inc = (s: GameState) => { const c = structuredClone(s); for (let i = 0; i < 3; i++) tick(c, 1, { offline: true }); return tick(c, 1, { offline: true }).energy; };
const base = inc(s0);
const N = 10;
function test(label: string, f: (s: GameState) => number) {
  const s = structuredClone(s0); const cost = f(s); const e = inc(s);
  console.log(label.padEnd(16), 'income x', (e / base).toFixed(3), 'cost/income-s', (cost / base).toExponential(1), 'elasticity-ish', (Math.log(e / base) / Math.log(1 + cost / (s0.energy + 1))).toFixed(3));
}
const m = computeMods(s0);
for (const id of ['pp', 'source', 'cno'] as const) test(`${id} +${N}`, (s) => { const c = channelCost(s, id, m, N); s.channels[id] += N; return c; });
for (const t of ['dipole', 'rf', 'quad', 'cryo', 'detector']) test(`${t} all +${N}`, (s) => { let c = 0; s.slots.forEach((sl, i) => { if (sl?.t === t) { for (let k = 0; k < N; k++) { c += upgradeCost(s, i); sl.l++; } } }); return c; });
console.log('slots', s0.slots.map((x) => x ? `${x.t[0]}${x.l}` : '.').join(' '));
console.log('energy', s0.energy.toExponential(2), 'income', base.toExponential(2));
