import type { Iso } from './isotopes';

/** Coulomb barrier (MeV) between two nuclei: 1.44·Z1·Z2 / (1.2·(A1^⅓ + A2^⅓)) */
export function coulombBarrier(z1: number, a1: number, z2: number, a2: number): number {
  return (1.44 * z1 * z2) / (1.2 * (Math.cbrt(a1) + Math.cbrt(a2)));
}

export type ChannelId = 'source' | 'pp' | 'pd' | 'he3' | 'alpha3' | 'cno' | 'calpha' | 'spall';

export type EraId = 'beam' | 'pp' | 'helium' | 'cno' | 'cosmic';

/** Eras in the order the player meets them. Phase 2 adds stellar burning stages here. */
export const ERAS: { id: EraId; name: string; blurb: string }[] = [
  { id: 'beam', name: 'Beamline', blurb: 'The accelerator itself' },
  { id: 'pp', name: 'Proton–proton chain', blurb: 'How the Sun shines' },
  { id: 'helium', name: 'Helium burning', blurb: 'Red giants forge carbon and oxygen' },
  { id: 'cno', name: 'CNO cycle', blurb: 'Carbon catalyses hydrogen burning in heavier stars' },
  { id: 'cosmic', name: 'Cosmic rays', blurb: 'Fragments chipped off in deep space' },
];

export interface ChannelDef {
  id: ChannelId;
  name: string;
  eq: string;
  inputs: Partial<Record<Iso, number>>;
  outputs: Partial<Record<Iso, number>>;
  /** energy released per reaction in MeV (negative = endothermic) */
  q: number;
  /** beam energy needed, MeV */
  barrier: number;
  /** reactions per second per level */
  baseRate: number;
  baseCost: number; // eV
  growth: number;
  /** element symbol that must be discovered to unlock (or special key) */
  unlock: string | null;
  unlockText: string;
  fact: string;
  color: number;
  /** fed directly by the proton beam: rate scales with Ion Source current */
  pfed?: boolean;
  /** which stage of nucleosynthesis this belongs to; the Reactor groups by era */
  era: EraId;
}

export const CHANNELS: ChannelDef[] = [
  {
    id: 'source', era: 'beam', name: 'Ion Source', eq: 'H₂ gas → p⁺ beam',
    inputs: {}, outputs: {}, q: 0, barrier: 0,
    baseRate: 1, baseCost: 4e6, growth: 1.22, unlock: null, unlockText: '',
    fact: 'A duoplasmatron strips electrons off hydrogen. Every proton in CERN\'s beams starts as gas from one small bottle. Hydrogen is 74% of all normal matter, so you will never run out.',
    color: 0xff5470,
  },
  {
    id: 'pp', era: 'pp', name: 'pp Fusion', eq: 'p + p → ²H + e⁺ + ν',
    inputs: {}, outputs: { d: 1 }, q: 1.442, barrier: coulombBarrier(1, 1, 1, 1), pfed: true,
    baseRate: 1, baseCost: 2e6, growth: 1.15, unlock: null, unlockText: '',
    fact: 'The weak force has to turn a proton into a neutron mid-collision, so in the Sun a proton waits about 9 billion years for this.',
    color: 0xff8a5c,
  },
  {
    id: 'pd', era: 'pp', name: 'Deuteron Capture', eq: '²H + p → ³He + γ',
    inputs: { d: 1 }, outputs: { he3: 1 }, q: 5.493, barrier: coulombBarrier(1, 2, 1, 1),
    baseRate: 1, baseCost: 1.2e8, growth: 1.16, unlock: 'D', unlockText: 'Make deuterium',
    fact: 'In the Sun, a deuteron survives only about 1 second before swallowing another proton.',
    color: 0xffc36b,
  },
  {
    id: 'he3', era: 'pp', name: 'Helium-3 Fusion', eq: '³He + ³He → ⁴He + 2p',
    inputs: { he3: 2 }, outputs: { he4: 1 }, q: 12.86, barrier: coulombBarrier(2, 3, 2, 3),
    baseRate: 0.6, baseCost: 2.5e13, growth: 1.17, unlock: 'He3', unlockText: 'Make helium-3',
    fact: 'The last step of the pp-I chain. It hands back two protons, so the chain partly feeds itself.',
    color: 0xfff176,
  },
  {
    id: 'alpha3', era: 'helium', name: 'Triple-Alpha', eq: '3 ⁴He → ¹²C + γ',
    inputs: { he4: 3 }, outputs: { c12: 1 }, q: 7.275, barrier: coulombBarrier(2, 4, 2, 4),
    baseRate: 0.04, baseCost: 5e16, growth: 1.18, unlock: 'He', unlockText: 'Discover helium',
    fact: '⁸Be falls apart in 10⁻¹⁶ s. Carbon only forms because a third alpha hits the 7.65 MeV Hoyle resonance first.',
    color: 0x7cf2c8,
  },
  {
    id: 'cno', era: 'cno', name: 'CNO Cycle', eq: '4p —(C,N,O)→ ⁴He + 2e⁺ + 2ν',
    inputs: {}, outputs: { he4: 1 }, q: 25.03, barrier: coulombBarrier(1, 1, 6, 12), pfed: true,
    baseRate: 0.5, baseCost: 2e20, growth: 1.19, unlock: 'C', unlockText: 'Discover carbon',
    fact: 'Carbon, nitrogen and oxygen act as catalysts: they are not used up. Stars heavier than ~1.3 Suns run mainly on this cycle.',
    color: 0x5cc8ff,
  },
  {
    id: 'calpha', era: 'helium', name: 'Alpha Capture', eq: '¹²C + ⁴He → ¹⁶O + γ',
    inputs: { c12: 1, he4: 1 }, outputs: { o16: 1 }, q: 7.162, barrier: coulombBarrier(6, 12, 2, 4),
    baseRate: 0.2, baseCost: 1.5e24, growth: 1.2, unlock: 'N', unlockText: 'Discover nitrogen',
    fact: 'The ratio of carbon to oxygen in the universe hinges on this one reaction rate, still not measured precisely.',
    color: 0x9b8cff,
  },
  {
    id: 'spall', era: 'cosmic', name: 'Spallation Target', eq: 'p + ¹⁶O → Li, Be, B fragments',
    inputs: { o16: 1 }, outputs: { li7: 0.35, be9: 0.15, b11: 0.5 }, q: -40, barrier: 30, pfed: true,
    baseRate: 0.1, baseCost: 1e23, growth: 1.2, unlock: 'cosmic', unlockText: 'Stardust perk: Cosmic Rays',
    fact: 'Galactic cosmic rays chip lithium, beryllium and boron off heavier nuclei. It costs energy, but stars can\'t make these elements any other way.',
    color: 0xff7ce6,
  },
];

export const CHANNEL_BY_ID = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<ChannelId, ChannelDef>;

/** Share of the carbon stock per second that a running CNO cycle parks as nitrogen-14. */
export const CNO_C_TO_N = 0.02;
