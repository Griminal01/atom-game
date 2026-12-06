/**
 * Phase 4: the actinides and their decay chains.
 *
 * Thorium and uranium are made only by the r-process. The six elements between polonium and
 * thorium (At, Rn, Fr, Ra, Ac, Pa) have no long-lived isotope at all: in nature they exist only
 * as daughters in the decay chains of thorium, uranium and (in fresh r-process matter) neptunium.
 *
 * Secular equilibrium: once a chain has run for a few of its daughters' half-lives, each daughter
 * settles at N_d = b · N_p · T_d / T_p (branching ratio × parent stock × ratio of half-lives).
 * The ratios below are computed from real half-lives, so the order the daughters are found in
 * comes straight from the physics.
 */

/** Long-lived parents, held as permanent stocks (atoms). */
export type Parent = 'th232' | 'u238' | 'u235' | 'np237' | 'pu244' | 'cm247';
export const PARENTS: Parent[] = ['th232', 'u238', 'u235', 'np237', 'pu244', 'cm247'];

export type Actinides = Record<Parent, number>;
export function freshActinides(): Actinides {
  return { th232: 0, u238: 0, u235: 0, np237: 0, pu244: 0, cm247: 0 };
}

const YEAR = 3.156e7; // seconds

export interface ParentDef {
  id: Parent;
  /** element symbol */
  el: string;
  a: number;
  label: string;
  /** real half-life, years */
  half: number;
  /** total energy released down the whole series, MeV per parent decay */
  q: number;
  /** share of a flood's actinide matter (r-process production ratios, ²³⁸U = 1) */
  make: number;
  /** extinct in nature: decays on the game clock, seconds (undefined = lives forever in game) */
  gameHalf?: number;
  /** what it decays into on the game clock (the next long-lived member of its series) */
  into?: Parent;
  series: string;
}

/**
 * Extinct radionuclides decay on a compressed clock, half a game hour per million years: the
 * neptunium series runs hot for an hour or two after each supernova (so francium and astatine
 * measure the size of each flood, not how long ago it was), plutonium lingers for a day or two.
 */
export const HOURS_PER_MY = 0.5;

export const PARENT_DEFS: Record<Parent, ParentDef> = {
  th232: { id: 'th232', el: 'Th', a: 232, label: '²³²Th', half: 1.405e10, q: 42.6, make: 1.7, series: 'Thorium (4n)' },
  u238: { id: 'u238', el: 'U', a: 238, label: '²³⁸U', half: 4.468e9, q: 51.7, make: 1.0, series: 'Uranium (4n+2)' },
  u235: { id: 'u235', el: 'U', a: 235, label: '²³⁵U', half: 7.04e8, q: 46.4, make: 1.4, series: 'Actinium (4n+3)' },
  np237: { id: 'np237', el: 'Np', a: 237, label: '²³⁷Np', half: 2.144e6, q: 49.3, make: 0.9, gameHalf: 2.144 * HOURS_PER_MY * 3600, series: 'Neptunium (4n+1)' },
  pu244: { id: 'pu244', el: 'Pu', a: 244, label: '²⁴⁴Pu', half: 8.0e7, q: 4.7, make: 0.4, gameHalf: 80 * HOURS_PER_MY * 3600, into: 'th232', series: 'Thorium (4n)' },
  cm247: { id: 'cm247', el: 'Cm', a: 247, label: '²⁴⁷Cm', half: 1.56e7, q: 5.4, make: 0.25, gameHalf: 15.6 * HOURS_PER_MY * 3600, into: 'u235', series: 'Actinium (4n+3)' },
};

/** A route to a daughter: the isotope, its parent, branching ratio and real half-life (seconds). */
export interface Route {
  iso: string;
  parent: Parent;
  branch: number;
  /** daughter half-life, seconds */
  half: number;
}

export interface DaughterDef {
  sym: string;
  routes: Route[];
  /** game seconds for the bar to grow most of the way to equilibrium (1 − 1/e) */
  tau: number;
  /** one line for the Chains view */
  note: string;
}

/** Atoms of daughter per parent atom at secular equilibrium. */
export function ratio(r: Route): number {
  return (r.branch * r.half) / (PARENT_DEFS[r.parent].half * YEAR);
}

const MIN = 60;
const H = 3600;

/** The six chain daughters, in the order the physics finds them. */
export const DAUGHTERS: DaughterDef[] = [
  {
    sym: 'Pa', tau: 30 * MIN,
    routes: [
      { iso: '²³¹Pa', parent: 'u235', branch: 1, half: 32760 * YEAR },
      { iso: '²³³Pa', parent: 'np237', branch: 1, half: 26.98 * 86400 },
    ],
    note: 'Protactinium-231 lives 33,000 years: the most plentiful daughter, a step below uranium-235.',
  },
  {
    sym: 'Ra', tau: 1 * H,
    routes: [
      { iso: '²²⁶Ra', parent: 'u238', branch: 1, half: 1600 * YEAR },
      { iso: '²²⁸Ra', parent: 'th232', branch: 1, half: 5.75 * YEAR },
      { iso: '²²⁵Ra', parent: 'np237', branch: 1, half: 14.9 * 86400 },
    ],
    note: 'Radium-226, five α decays below uranium-238. Marie Curie refined 0.1 g of it from tonnes of pitchblende.',
  },
  {
    sym: 'Ac', tau: 1.5 * H,
    routes: [
      { iso: '²²⁷Ac', parent: 'u235', branch: 1, half: 21.77 * YEAR },
      { iso: '²²⁵Ac', parent: 'np237', branch: 1, half: 9.92 * 86400 },
      { iso: '²²⁸Ac', parent: 'th232', branch: 1, half: 6.15 * H },
    ],
    note: 'Actinium-227: 22 years, in the actinium series that uranium-235 heads.',
  },
  {
    sym: 'Rn', tau: 2 * H,
    routes: [
      { iso: '²²²Rn', parent: 'u238', branch: 1, half: 3.8235 * 86400 },
      { iso: '²²⁰Rn', parent: 'th232', branch: 1, half: 55.6 },
      { iso: '²¹⁹Rn', parent: 'u235', branch: 1, half: 3.96 },
    ],
    note: 'Radon is a gas: it seeps out of rock, which is why it builds up in cellars.',
  },
  {
    sym: 'Fr', tau: 2.5 * H,
    routes: [
      { iso: '²²¹Fr', parent: 'np237', branch: 1, half: 4.8 * MIN },
      { iso: '²²³Fr', parent: 'u235', branch: 0.0138, half: 22 * MIN },
    ],
    note: 'Francium-223 comes off a 1.38% side branch of actinium-227. Fresh neptunium makes thousands of times more.',
  },
  {
    sym: 'At', tau: 3 * H,
    routes: [
      { iso: '²¹⁷At', parent: 'np237', branch: 1, half: 32.3e-3 },
      { iso: '²¹⁸At', parent: 'u238', branch: 0.0002, half: 1.5 },
    ],
    note: 'The rarest natural element: well under a gram in the whole Earth crust at any moment.',
  },
];

export const DAUGHTER_BY_SYM: Record<string, DaughterDef> = Object.fromEntries(DAUGHTERS.map((d) => [d.sym, d]));

/** Elements Phase 4 discovers, in order. */
export const ACTINIDE_ORDER = ['Th', 'U', 'Pa', 'Ra', 'Ac', 'Rn', 'Fr', 'At'];

/**
 * r-only isotopes: stable nuclei the s-process can't reach because an unstable neighbour shields
 * them. Only the r-process makes them, from the neutron-rich side. Each one charted is worth
 * +1% energy, the same rule as the s-process cells.
 */
export const R_ONLY: { iso: string; sym: string; a: number }[] = [
  ['Zn', 70], ['Ge', 76], ['Se', 82], ['Zr', 96], ['Mo', 100], ['Ru', 104], ['Pd', 110], ['Cd', 116], ['Sn', 122], ['Sn', 124],
  ['Te', 128], ['Te', 130], ['Xe', 134], ['Xe', 136], ['Ce', 142], ['Nd', 148], ['Nd', 150], ['Sm', 154], ['Gd', 160], ['Er', 170],
  ['Yb', 176], ['W', 186], ['Os', 192], ['Pt', 198], ['Hg', 204],
].map(([sym, a]) => ({ sym: sym as string, a: a as number, iso: `${sup(a as number)}${sym}` }));

function sup(n: number): string {
  return String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
}

/**
 * Atoms needed to discover each Phase 4 element. Th and U count the parent stock; the daughters
 * count the most atoms ever present at once (times the assay). Real ratios set the order;
 * these are tuned by the balance bot for pacing.
 */
export const ACTINIDE_AT: Record<string, number> = {
  Th: 1e19, U: 1e19, Pa: 1.4e15, Ra: 1.5e13, Ac: 6e12, Rn: 7.5e8, Fr: 5e7, At: 1e4,
};

export const ACTINIDE_HINTS: Record<string, string> = {
  Th: 'Go Supernova: only the r-process makes thorium. Freeze the Neutron Flood once it reaches the actinides',
  U: 'Go Supernova: the Neutron Flood makes uranium-238 and uranium-235 alongside thorium',
  Pa: 'Uranium-235 decays to protactinium-231: let the chain grow in, or make more uranium-235',
  Ra: 'Radium-226 sits five steps down the uranium-238 chain: it needs a big uranium stock',
  Ac: 'Actinium-227 comes from uranium-235. Burning it in the Oklo Pile slows this bar',
  Rn: 'Radon-222 lives under four days: only a huge uranium-238 stock holds enough at once',
  Fr: 'Watch right after a supernova: fresh neptunium-237 makes francium-221 thousands of times faster than uranium does',
  At: 'The rarest natural element. Astatine-217 comes from fresh neptunium: catch it in the hours after a big flood',
};

export const ACTINIDE_QUARKS: Record<string, number> = { Th: 80, U: 80, Pa: 70, Ra: 75, Ac: 75, Rn: 80, Fr: 90, At: 120 };
