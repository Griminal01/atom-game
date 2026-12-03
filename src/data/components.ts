export type CompType = 'dipole' | 'quad' | 'rf' | 'cryo' | 'detector';

export interface CompDef {
  id: CompType;
  name: string;
  short: string;
  color: number;
  css: string;
  stat: string;
  desc: string;
  /** output per power unit */
  base: number;
  heat: number; // heat per level
  placeBase: number; // eV
  placeGrowth: number;
  upBase: number;
  upGrowth: number;
}

export const COMPONENTS: CompDef[] = [
  {
    id: 'dipole', name: 'Dipole Magnet', short: 'DIP', color: 0x4d8bff, css: '#4d8bff',
    stat: 'Bending', base: 0.5, heat: 1,
    desc: 'Bends the beam around the ring. Beam energy can\'t exceed what your dipoles can bend.',
    placeBase: 2e6, placeGrowth: 12, upBase: 4e5, upGrowth: 1.38,
  },
  {
    id: 'rf', name: 'RF Cavity', short: 'RF', color: 0xffa94d, css: '#ffa94d',
    stat: 'Acceleration', base: 0.5, heat: 1.5,
    desc: 'Kicks the bunches faster on every lap. RF cavities next to each other chain for +20% each.',
    placeBase: 2e6, placeGrowth: 12, upBase: 4e5, upGrowth: 1.38,
  },
  {
    id: 'quad', name: 'Quadrupole', short: 'QUAD', color: 0x51e8a0, css: '#51e8a0',
    stat: 'Luminosity', base: 0.1, heat: 0.6,
    desc: 'Squeezes the beam so more particles collide. +50% next to each dipole.',
    placeBase: 2e8, placeGrowth: 15, upBase: 4e7, upGrowth: 1.6,
  },
  {
    id: 'cryo', name: 'Cryo Plant', short: 'CRYO', color: 0x66e3ff, css: '#66e3ff',
    stat: 'Cooling', base: 8, heat: 0,
    desc: 'Removes heat. Neighbours become superconducting: +25% output each.',
    placeBase: 8e7, placeGrowth: 15, upBase: 2e7, upGrowth: 1.42,
  },
  {
    id: 'detector', name: 'Detector', short: 'DET', color: 0xc77dff, css: '#c77dff',
    stat: 'Data', base: 0.03, heat: 0.5,
    desc: 'Records collisions as research Data. Double output at the interaction point (top slot).',
    placeBase: 5e6, placeGrowth: 20, upBase: 2e6, upGrowth: 1.45,
  },
];

export const COMP_BY_ID = Object.fromEntries(COMPONENTS.map((c) => [c.id, c])) as Record<CompType, CompDef>;

/**
 * Nested rings, CERN-style. Slots are one flat array: the Booster is 0..11 and
 * the Synchrotron 12..27. The Booster's beam is injected into the Synchrotron,
 * which multiplies it; each ring's quadrupoles multiply luminosity.
 */
export interface RingDef {
  id: 'booster' | 'synch';
  name: string;
  start: number;
  n: number;
  /** price multiplier for parts on this ring: bigger magnets for a bigger ring */
  costMult: number;
  blurb: string;
}

export const RINGS: RingDef[] = [
  { id: 'booster', name: 'Booster', start: 0, n: 12, costMult: 1, blurb: 'Your first ring. Sets the injection energy.' },
  { id: 'synch', name: 'Synchrotron', start: 12, n: 16, costMult: 1e18, blurb: 'Takes the Booster\'s beam and multiplies it. Its quadrupoles multiply luminosity.' },
];

/** Slots across every ring. */
export const RING_SLOTS = RINGS.reduce((a, r) => a + r.n, 0);
/** The Booster's interaction point (kept for the single-ring layout). */
export const IP_SLOT = 0;

export function ringOf(i: number): number {
  return RINGS.findIndex((r) => i >= r.start && i < r.start + r.n);
}

/** Each ring's top slot is where its beams cross. */
export function isIP(i: number): boolean {
  return RINGS.some((r) => r.start === i);
}
export const BASE_COOLING = 10;
