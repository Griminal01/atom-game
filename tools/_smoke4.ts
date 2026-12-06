// quick smoke test of the Phase 4 bot from a synthetic nova-ready state
import { readFileSync } from 'fs';
import { deserialize } from '../src/core/save';
import { simulate } from './bot';
const s = deserialize(readFileSync(process.argv[2], 'utf8'))!;
const order = ['Ga','Ge','As','Se','Br','Kr','Rb','Sr','Y','Zr','Nb','Mo','Tc','Ru','Rh','Pd','Ag','Cd','In','Sn','Sb','Te','I','Xe','Cs','Ba','La','Ce','Pr','Nd','Pm','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu','Hf','Ta','W','Re','Os','Ir','Pt','Au','Hg','Tl','Pb','Bi','Po'];
for (const x of order) if (!s.discovered.includes(x)) s.discovered.push(x);
s.star = 'M'; s.stocks.fe56 = 5e18; s.runEnergy = 1e70; s.collapses = Math.max(s.collapses, 40); s.time = 3 * 3600;
const r = simulate({ from: s, hours: Number(process.argv[3] ?? 6), multi: true, quiet: true });
console.log(r.log.filter((l) => /discovered|COLLAPSE|SUPERNOVA|FREEZE/.test(l)).join('\n'));
