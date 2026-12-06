import type { Mods } from '../core/mods';

/**
 * Phase 4: what a supernova leaves behind. The star you collapse decides it, as in nature:
 * red and blue supergiants leave neutron stars, the heaviest stars collapse to black holes.
 */
export type RemnantKind = 'ns' | 'bh';

export interface Remnant {
  k: RemnantKind;
  /** solar masses */
  m: number;
  /** star class that exploded */
  star: string;
  /** supernova number */
  n: number;
}

/** Star class → remnant. Low-mass stars (G, K, A) never go supernova. */
export const REMNANT_OF: Record<string, RemnantKind> = { M: 'ns', B: 'ns', O: 'bh', WR: 'bh', LBV: 'bh' };

export const REMNANT_NAME: Record<RemnantKind, string> = { ns: 'Neutron star', bh: 'Black hole' };

export type RBranch = 'trunk' | 'pulsar' | 'accretion';

export interface RPerkDef {
  id: string;
  name: string;
  branch: RBranch;
  /** remnants of the branch's kind needed (pulsar: neutron stars, accretion: black holes) */
  tier: number;
  max: number;
  /** Remnant Mass for the next level */
  cost: (l: number) => number;
  desc: (l: number) => string;
  fact: string;
  /** `boost` is the branch multiplier from Bell Burnell or Schwarzschild */
  apply: (m: Mods, l: number, boost: number) => void;
}

const x = (v: number, d = 2) => `×${v.toFixed(d)}`;
const arrow = (f: (l: number) => number, d = 2) => (l: number) => `${x(f(l), d)} → ${x(f(l + 1), d)}`;

export const RPERKS: RPerkDef[] = [
  // ------------------------------------------------------------ trunk: any remnant
  {
    id: 'crab', name: 'Crab Nebula', branch: 'trunk', tier: 0, max: 20, cost: (l) => Math.ceil(2 * Math.pow(1.6, l)),
    desc: (l) => `Stardust ${arrow((k) => Math.pow(2, k), 0)(l)}`,
    fact: 'Chinese astronomers saw its supernova in daylight for 23 days in 1054. The pulsar inside still spins 30 times a second.',
    apply: (m, l) => { m.stardust *= Math.pow(2, l); },
  },
  {
    id: 'memory', name: 'Constellation Memory', branch: 'trunk', tier: 0, max: 10, cost: (l) => 3 + 3 * l,
    desc: (l) => `Constellation perks cost −${Math.round((1 - Math.pow(0.85, l)) * 100)}% → −${Math.round((1 - Math.pow(0.85, l + 1)) * 100)}%`,
    fact: 'Supernova remnants seed the gas that the next stars form from. Your Sun is made partly from them.',
    apply: (m, l) => { m.perkCost *= Math.pow(0.85, l); },
  },
  {
    id: 'neutrino', name: 'Neutrino Burst', branch: 'trunk', tier: 0, max: 10, cost: (l) => 2 + 2 * l,
    desc: (l) => `Every run starts with ${l ? `10^${15 + 3 * l} eV` : 'nothing extra'} → 10^${15 + 3 * (l + 1)} eV`,
    fact: '99% of a supernova\'s energy leaves as neutrinos. SN 1987A sent about 25 of them into three detectors on Earth, hours before the light arrived.',
    apply: (m, l) => { m.startEnergy = Math.max(m.startEnergy, Math.pow(10, 15 + 3 * l)); },
  },
  {
    id: 'enrich', name: 'Enriched Gas', branch: 'trunk', tier: 0, max: 10, cost: (l) => Math.ceil(3 * Math.pow(1.5, l)),
    desc: (l) => `Iron seeds from each supernova ${arrow((k) => 1 + 0.5 * k, 1)(l)}`,
    fact: 'A core-collapse supernova throws out about 0.07 Suns of nickel-56, which decays to iron.',
    apply: (m, l) => { m.novaSeeds *= 1 + 0.5 * l; },
  },
  {
    id: 'fallback', name: 'Fallback Shell', branch: 'trunk', tier: 0, max: 5, cost: (l) => 5 + 5 * l,
    desc: (l) => `Keep ${10 * l}% → ${10 * (l + 1)}% of your Stardust through a supernova`,
    fact: 'Not all the ejecta escapes: some falls back onto the remnant in the first hours.',
    apply: (m, l) => { m.keepDust = Math.max(m.keepDust, 0.1 * l); },
  },
  // ------------------------------------------------------------ pulsar: neutron-star remnants
  {
    id: 'lighthouse', name: 'Lighthouse', branch: 'pulsar', tier: 1, max: 10, cost: (l) => 3 + 3 * l,
    desc: (l) => `Resonance window +${10 * l}% → +${10 * (l + 1)}%, taps ${arrow((k) => 1 + 0.3 * k, 1)(l)}`,
    fact: 'A pulsar\'s beam sweeps past Earth once a turn, like a lighthouse. The Crab pulsar flashes 30 times a second.',
    apply: (m, l, b) => { m.comboWindowMs *= 1 + 0.1 * l * b; m.tap *= 1 + 0.3 * l * b; },
  },
  {
    id: 'glitch', name: 'Glitch', branch: 'pulsar', tier: 1, max: 10, cost: (l) => 4 + 3 * l,
    desc: (l) => `Exotic particles ${arrow((k) => 1 + 0.15 * k)(l)} as often`,
    fact: 'Pulsars sometimes spin up suddenly: a "glitch", when the superfluid inside the crust lets go.',
    apply: (m, l, b) => { m.exoticFreq *= 1 + 0.15 * l * b; },
  },
  {
    id: 'spindown', name: 'Spin-down Wind', branch: 'pulsar', tier: 2, max: 20, cost: (l) => Math.ceil(5 * Math.pow(1.5, l)),
    desc: (l) => `¹³C Pocket & ²²Ne Burner ${arrow((k) => Math.pow(1.3, k))(l)}`,
    fact: 'A pulsar loses spin by blowing a wind of particles: the Crab Nebula still glows because of it.',
    apply: (m, l, b) => { const f = Math.pow(1.3, l * b); m.channel.n13c *= f; m.channel.n22ne *= f; },
  },
  {
    id: 'msclock', name: 'Millisecond Clock', branch: 'pulsar', tier: 2, max: 10, cost: (l) => Math.ceil(6 * Math.pow(1.5, l)),
    desc: (l) => `All reactions ${arrow((k) => Math.pow(1.15, k))(l)}`,
    fact: 'Millisecond pulsars keep time as well as atomic clocks. Pulsar timing arrays use them to hear gravitational waves.',
    apply: (m, l, b) => { m.allRate *= Math.pow(1.15, l * b); },
  },
  {
    id: 'mrjet', name: 'Magnetorotational Jet', branch: 'pulsar', tier: 3, max: 10, cost: (l) => Math.ceil(8 * Math.pow(1.5, l)),
    desc: (l) => `Neutron Flood yields ${arrow((k) => 1 + 0.25 * k)(l)}`,
    fact: 'A fast-spinning, highly magnetised core may launch jets that carry neutron-rich matter out: a proposed r-process site.',
    apply: (m, l, b) => { m.floodYield *= 1 + 0.25 * l * b; },
  },
  // ------------------------------------------------------------ accretion: black-hole remnants
  {
    id: 'disk', name: 'Accretion Disk', branch: 'accretion', tier: 1, max: 20, cost: (l) => Math.ceil(3 * Math.pow(1.5, l)),
    desc: (l) => `Energy ${arrow((k) => Math.pow(1.4, k))(l)}`,
    fact: 'Gas falling into a black hole can release up to 40% of its rest mass as light, far more than fusion\'s 0.7%.',
    apply: (m, l, b) => { m.energy *= Math.pow(1.4, l * b); },
  },
  {
    id: 'collapsar', name: 'Collapsar Wind', branch: 'accretion', tier: 1, max: 10, cost: (l) => 4 + 4 * l,
    desc: (l) => `Neutron Flood yields ${arrow((k) => 1 + 0.25 * k)(l)}, fission ${arrow((k) => 1 + 0.5 * k, 1)(l)}`,
    fact: 'Winds off the disk around a newborn black hole may be neutron-rich enough for the full r-process (Siegel, 2019).',
    apply: (m, l, b) => { m.floodYield *= 1 + 0.25 * l * b; m.fission *= 1 + 0.5 * l * b; },
  },
  {
    id: 'horizon', name: 'Event Horizon', branch: 'accretion', tier: 2, max: 6, cost: (l) => 8 + 6 * l,
    desc: (l) => `Photodisintegration losses −${5 * l}% → −${5 * (l + 1)}%`,
    fact: 'Nothing comes back out, not even the gamma rays. Schwarzschild found the radius in 1916, in the trenches.',
    apply: (m, l, b) => { m.photo *= 1 - 0.05 * l * Math.min(1, b); },
  },
  {
    id: 'jetpower', name: 'Jet Power', branch: 'accretion', tier: 2, max: 10, cost: (l) => Math.ceil(6 * Math.pow(1.5, l)),
    desc: (l) => `Dipoles & RF ${arrow((k) => 1 + 0.4 * k, 1)(l)}`,
    fact: 'Black-hole jets accelerate particles to energies no collider on Earth comes near.',
    apply: (m, l, b) => { m.dipole *= 1 + 0.4 * l * b; m.rf *= 1 + 0.4 * l * b; },
  },
  {
    id: 'grb', name: 'Gamma-ray Burst', branch: 'accretion', tier: 3, max: 5, cost: (l) => 12 + 10 * l,
    desc: (l) => `Each run opens with ×${1 + 4 * l} → ×${1 + 4 * (l + 1)} energy for 10 minutes`,
    fact: 'Long gamma-ray bursts, the brightest explosions known, come from collapsars: Wolf–Rayet stars collapsing to black holes.',
    apply: (m, l, b) => { m.grb = Math.max(m.grb, 1 + 4 * l * b); },
  },
];

export const RPERK_BY_ID: Record<string, RPerkDef> = Object.fromEntries(RPERKS.map((p) => [p.id, p]));
