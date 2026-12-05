/**
 * The s-process path from iron to bismuth: one station per element, on the real
 * slow-neutron-capture path through the Chart of Nuclides.
 *
 * A station's nuclei climb by neutron capture from the entry isotope `a` until they reach
 * a β⁻-unstable isotope (A = a + k), which decays into the next element. `t` is the climb's
 * resistance, Σ 1/σ over the k captures, with σ the Maxwellian-averaged cross-section at
 * kT = 30 keV in millibarn (approximate values after the KADoNiS compilation). Nuclei with
 * tiny cross-sections, at the magic neutron numbers 50, 82 and 126, are where matter piles up:
 * the three s-process abundance peaks at Sr, Ba and Pb.
 *
 * Some stations end on a long-lived isotope instead: a branch point. There the nucleus either
 * captures again (it needs `kc` more neutrons) or waits to decay. Which wins depends on the
 * neutron density, exactly as in red giants.
 */

export interface Branch {
  /** isotope label, e.g. ⁸⁵Kr */
  label: string;
  /** mass number of the branch isotope */
  a: number;
  /** real half-life in days */
  half: number;
  /** real half-life, as written */
  real: string;
  /** capture cross-section, mb */
  sig: number;
  /** decay energy, MeV (β⁻ plus γ, or α) */
  q: number;
  /** neutrons the capture route uses to reach the next element */
  kc: number;
  /** what the decay heat is good for, in a line */
  note: string;
  /** decay products go to this station (default: the next one) */
  to?: string;
  /** never captures (the decay is the only way on) */
  noCapture?: boolean;
}

export interface Station {
  sym: string;
  z: number;
  /** entry mass number */
  a: number;
  /** neutron captures to the station's exit (or its branch isotope) */
  k: number;
  /** climb resistance Σ1/σ, mb⁻¹ */
  t: number;
  branch?: Branch;
  /** magic-number bottleneck, for the chart and the hints */
  magic?: string;
}

type Raw = [sym: string, z: number, a: number, k: number, t: number, extra?: Partial<Station>];

const RAW: Raw[] = [
  ['Fe', 26, 56, 3, 0.184],
  ['Co', 27, 59, 1, 0.026, { branch: { label: '⁶⁰Co', a: 60, half: 1925, real: '5.27 years', sig: 50, q: 2.82, kc: 1, note: 'The classic gamma source: hospitals used it for radiotherapy.' } }],
  ['Ni', 28, 60, 3, 0.125, { branch: { label: '⁶³Ni', a: 63, half: 36900, real: '101 years', sig: 31, q: 0.067, kc: 2, note: 'Powers betavoltaic batteries that last for decades.' } }],
  ['Cu', 29, 63, 1, 0.018],
  ['Zn', 30, 64, 5, 0.1],
  ['Ga', 31, 69, 1, 0.007],
  ['Ge', 32, 70, 5, 0.072],
  ['As', 33, 75, 1, 0.003],
  ['Se', 34, 76, 5, 0.053],
  ['Br', 35, 81, 1, 0.004],
  ['Kr', 36, 82, 3, 0.041, { branch: { label: '⁸⁵Kr', a: 85, half: 3910, real: '10.7 years', sig: 55, q: 0.687, kc: 2, note: 'Its ratio to ⁸⁶Kr in meteorites measures the neutron density inside red giants.' } }],
  ['Rb', 37, 85, 1, 0.0043],
  ['Sr', 38, 86, 3, 0.188, { magic: 'N = 50' }],
  ['Y', 39, 89, 1, 0.053, { magic: 'N = 50' }],
  ['Zr', 40, 90, 3, 0.095, { magic: 'N = 50' }],
  ['Nb', 41, 93, 1, 0.004],
  ['Mo', 42, 94, 5, 0.035],
  ['Tc', 43, 99, 1, 0.001],
  ['Ru', 44, 100, 3, 0.0125],
  ['Rh', 45, 103, 1, 0.0012],
  ['Pd', 46, 104, 5, 0.013],
  ['Ag', 47, 109, 1, 0.0013],
  ['Cd', 48, 110, 5, 0.02],
  ['In', 49, 115, 1, 0.0013],
  ['Sn', 50, 116, 5, 0.073, { magic: 'Z = 50' }],
  ['Sb', 51, 121, 1, 0.0019],
  ['Te', 52, 122, 5, 0.025],
  ['I', 53, 127, 1, 0.0016],
  ['Xe', 54, 128, 5, 0.031],
  ['Cs', 55, 133, 1, 0.002, { branch: { label: '¹³⁴Cs', a: 134, half: 754, real: '2.06 years', sig: 724, q: 2.06, kc: 2, note: 'A strong gamma emitter: hot, but it fades within hours here.' } }],
  ['Ba', 56, 134, 5, 0.3, { magic: 'N = 82' }],
  ['La', 57, 139, 1, 0.031, { magic: 'N = 82' }],
  ['Ce', 58, 140, 1, 0.091, { magic: 'N = 82' }],
  ['Pr', 59, 141, 1, 0.009, { magic: 'N = 82' }],
  ['Nd', 60, 142, 5, 0.058],
  ['Pm', 61, 147, 0, 0, { branch: { label: '¹⁴⁷Pm', a: 147, half: 958, real: '2.62 years', sig: 709, q: 0.225, kc: 1, note: 'Used in glow-in-the-dark watch dials and tiny nuclear batteries.' } }],
  ['Sm', 62, 148, 3, 0.0069, { branch: { label: '¹⁵¹Sm', a: 151, half: 32900, real: '90 years', sig: 3100, q: 0.077, kc: 2, note: 'Gentle and long-lived: a slow, steady heater.' } }],
  ['Eu', 63, 151, 3, 0.0011],
  ['Gd', 64, 154, 5, 0.0067],
  ['Tb', 65, 159, 1, 0.0006],
  ['Dy', 66, 160, 5, 0.0085],
  ['Ho', 67, 165, 1, 0.0008],
  ['Er', 68, 166, 3, 0.0056],
  ['Tm', 69, 169, 1, 0.0009, { branch: { label: '¹⁷⁰Tm', a: 170, half: 128.6, real: '129 days', sig: 1000, q: 0.968, kc: 1, note: 'Portable X-ray sources use it. Short-lived and hot.' } }],
  ['Yb', 70, 170, 5, 0.013],
  ['Lu', 71, 175, 1, 0.0015],
  ['Hf', 72, 176, 5, 0.011],
  ['Ta', 73, 181, 1, 0.0013],
  ['W', 74, 182, 3, 0.01, { branch: { label: '¹⁸⁵W', a: 185, half: 75.1, real: '75 days', sig: 700, q: 0.433, kc: 2, note: 'Its branching tells astronomers the temperature in the s-process zone.' } }],
  ['Re', 75, 185, 1, 0.0007],
  ['Os', 76, 186, 5, 0.0095],
  ['Ir', 77, 191, 1, 0.0007],
  ['Pt', 78, 192, 5, 0.01],
  ['Au', 79, 197, 1, 0.0017],
  ['Hg', 80, 198, 5, 0.037],
  ['Tl', 81, 203, 1, 0.008, { branch: { label: '²⁰⁴Tl', a: 204, half: 1380, real: '3.78 years', sig: 216, q: 0.764, kc: 2, note: 'Industry uses it to gauge the thickness of thin sheets.' } }],
  ['Pb', 82, 204, 5, 2.97, { magic: 'Z = 82, N = 126' }],
  ['Bi', 83, 209, 1, 0.38, { branch: { label: '²¹⁰Po', a: 210, half: 138.4, real: '138 days', sig: 0, q: 5.41, kc: 0, to: 'Pb', noCapture: true, note: 'Alpha decay at 5.4 MeV: it heated the Soviet Lunokhod Moon rovers through the lunar night.' } }],
];

export const STATIONS: Station[] = RAW.map(([sym, z, a, k, t, extra]) => ({ sym, z, a, k, t, ...extra }));
export const STATION_INDEX: Record<string, number> = Object.fromEntries(STATIONS.map((st, i) => [st.sym, i]));
export const BRANCH_STATIONS = STATIONS.map((st, i) => (st.branch ? i : -1)).filter((i) => i >= 0);

/** Where a station's decay route delivers. */
export function decayTarget(i: number): number {
  const to = STATIONS[i].branch?.to;
  return to ? STATION_INDEX[to] : i + 1;
}

/** Mean thermal neutron speed at kT = 30 keV, cm/s. */
const V_T = 2.4e8;

/** Share of nuclei at a branch point that capture rather than decay, at neutron density nn (cm⁻³). */
export function captureShare(b: Branch, nn: number): number {
  if (b.noCapture) return 0;
  const R = nn * b.sig * 1e-27 * V_T;
  const lambda = Math.LN2 / (b.half * 86400);
  return R / (R + lambda);
}

/** Game half-life of a branch isotope: 1 day = 5 s, as for ⁵⁶Ni and ⁵⁶Co. */
export function gameHalf(b: Branch): number {
  return b.half * 5;
}

/** Neutron captures from an iron-56 seed to reach the element at station `i`. */
export function capturesTo(i: number): number {
  let n = 0;
  for (let j = 0; j < i; j++) n += STATIONS[j].k + (STATIONS[j].branch?.kc ?? 0) * 0.5;
  return n;
}

/** Mass number of the isotope a station's climb exits on (or its branch isotope). */
export function exitA(st: Station): number {
  return st.a + st.k;
}

/** Isotope cells of the Chart a station's main path covers: [z, a] pairs. */
export function stationCells(st: Station): [number, number][] {
  const out: [number, number][] = [];
  for (let a = st.a; a <= st.a + st.k; a++) out.push([st.z, a]);
  return out;
}

/** Extra cells only the capture route at a branch point reaches. */
export function branchCells(st: Station): [number, number][] {
  const b = st.branch;
  if (!b || b.noCapture) return [];
  const out: [number, number][] = [];
  for (let a = b.a + 1; a <= b.a + b.kc; a++) out.push([st.z, a]);
  return out;
}

export const MAIN_CELLS = STATIONS.reduce((n, st) => n + stationCells(st).length, 0);
export const ALL_CELLS = MAIN_CELLS + STATIONS.reduce((n, st) => n + branchCells(st).length, 0);
