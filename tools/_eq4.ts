// equilibrium daughter levels vs discovery thresholds for a given actinide stock
import { DAUGHTERS, ACTINIDE_AT } from '../src/data/actinides';
import { equilibrium } from '../src/core/chains';
import { newGame } from '../src/core/state';
const s = newGame(0);
const k = Number(process.argv[2] ?? 1);
Object.assign(s.act, { th232: 1.97e19 * k, u238: 1.16e19 * k, u235: 1.62e19 * k, np237: 1.04e19, pu244: 4.6e18, cm247: 2.9e18 });
for (const d of DAUGHTERS) {
  const eq = equilibrium(s, d.sym);
  const np0 = { ...s.act }; s.act.np237 = 0; s.act.pu244 = 0; s.act.cm247 = 0;
  const eqLive = equilibrium(s, d.sym); Object.assign(s.act, np0);
  console.log(d.sym.padEnd(3), 'eq', eq.toExponential(2), 'live-only', eqLive.toExponential(2), 'need', ACTINIDE_AT[d.sym].toExponential(1), 'x', (eq / ACTINIDE_AT[d.sym]).toFixed(3));
}
