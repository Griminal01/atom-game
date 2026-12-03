import { readFileSync } from 'fs';
import { migrate } from '../src/core/save';
import { barrierOf, channelCapacity, channelCost, channelUnlocked, colliderStats, computeMods, crossSection, discoveryMult, nextDiscovery, coreMass, photoShare } from '../src/core/rules';
import { CHANNELS } from '../src/data/channels';
import { tick } from '../src/core/sim';
const e = (x: number) => x.toExponential(1);
for (const f of process.argv.slice(2)) {
  const s = migrate(JSON.parse(readFileSync(f, 'utf8')));
  const m = computeMods(s);
  const c = colliderStats(s, m);
  console.log(`\n== ${f.split('/').pop()} t=${s.time.toFixed(0)} E=${e(s.energy)} runE=${e(s.runEnergy)} disc=${s.discovered.join(',')} dmult=${discoveryMult(s).toFixed(1)}`);
  console.log(`beam=${e(c.beam)} boost=${c.boost.toFixed(1)} lumi=${e(c.lumi)} eff=${c.eff.toFixed(2)} allRate=${e(m.allRate)} energy=${e(m.energy)} perks=${JSON.stringify(s.perks)} next=${nextDiscovery(s)?.sym} core=${coreMass(s).toFixed(2)} photo=${photoShare(s, m).toFixed(2)}`);
  const c2 = structuredClone(s); const r = tick(c2, 1, { offline: true });
  console.log('energy/s', e(r.energy));
  for (const d of CHANNELS) {
    if (!channelUnlocked(s, d.id, m)) continue;
    const n = r.reactions[d.id] ?? 0;
    console.log(`${d.id.padEnd(8)} lv${String(s.channels[d.id]).padStart(4)} cost ${e(channelCost(s, d.id, m))} cap ${e(channelCapacity(s, d.id, m, c))} rx ${e(n)} E/s ${e(n * d.q * 1e6 * m.energy * discoveryMult(s))} xs ${crossSection(c.beam, barrierOf(d.id, m)).toFixed(3)} bar ${e(barrierOf(d.id, m))} util ${(r.util[d.id] ?? 0).toFixed(2)}`);
  }
  console.log('stocks', Object.entries(s.stocks).filter(([, v]) => v > 1).map(([k, v]) => `${k}:${e(v)}`).join(' '));
}
