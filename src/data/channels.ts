import type { Iso } from './isotopes';

/** Coulomb barrier (MeV) between two nuclei: 1.44·Z1·Z2 / (1.2·(A1^⅓ + A2^⅓)) */
export function coulombBarrier(z1: number, a1: number, z2: number, a2: number): number {
  return (1.44 * z1 * z2) / (1.2 * (Math.cbrt(a1) + Math.cbrt(a2)));
}

export type ChannelId = 'source' | 'pp' | 'pd' | 'he3' | 'alpha3' | 'cno' | 'calpha' | 'spall'
  // Phase 2: stellar burning
  | 'cc' | 'ccna' | 'nalpha' | 'nealpha' | 'mgp' | 'oo' | 'oop' | 'sialpha' | 'sp'
  | 'salpha' | 'arp' | 'aralpha' | 'cap' | 'caalpha' | 'tip' | 'tialpha' | 'crp' | 'cralpha'
  // Phase 3: neutron sources for the s-process
  | 'n13c' | 'n22ne'
  // Phase 4: fission
  | 'oklo';

export type EraId = 'beam' | 'pp' | 'helium' | 'cno' | 'cosmic' | 'carbon' | 'neon' | 'oxygen' | 'silicon' | 'sprocess' | 'actinides';

/** Eras in the order the player meets them. Phase 2 adds stellar burning stages here. */
export const ERAS: { id: EraId; name: string; blurb: string }[] = [
  { id: 'beam', name: 'Beamline', blurb: 'The accelerator itself' },
  { id: 'pp', name: 'Proton–proton chain', blurb: 'How the Sun shines' },
  { id: 'helium', name: 'Helium burning', blurb: 'Red giants forge carbon and oxygen' },
  { id: 'cno', name: 'CNO cycle', blurb: 'Carbon catalyses hydrogen burning in heavier stars' },
  { id: 'cosmic', name: 'Cosmic rays', blurb: 'Fragments chipped off in deep space' },
  { id: 'carbon', name: 'Carbon burning', blurb: 'Only stars over 8 Suns get hot enough' },
  { id: 'neon', name: 'Neon burning', blurb: 'A few years left in the star\'s life' },
  { id: 'oxygen', name: 'Oxygen burning', blurb: 'Months left: the core is 2 billion K' },
  { id: 'silicon', name: 'Silicon burning', blurb: 'One day left: climbing the alpha ladder to iron' },
  { id: 'sprocess', name: 'Neutron sources', blurb: 'Free neutrons for the s-process: see the Chart' },
  { id: 'actinides', name: 'Fission', blurb: 'Burn the r-process uranium-235' },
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
  /**
   * a star's own neutron source, not a collider channel: its rate is set by its level and the
   * s-process upgrades alone, so the neutron supply grows steadily rather than with every beam boost
   */
  stellar?: boolean;
  /** side branch: feeds on a minor isotope, so it may only take a small share of a contested input */
  side?: boolean;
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
    // the oxygen is a target the beam chips fragments off, not fuel: it is barely used up
    inputs: {}, outputs: { li7: 0.35, be9: 0.15, b11: 0.5 }, q: -40, barrier: 30, pfed: true,
    baseRate: 0.1, baseCost: 1e23, growth: 1.2, unlock: 'cosmic', unlockText: 'Stardust perk: Cosmic Rays',
    fact: 'Galactic cosmic rays chip lithium, beryllium and boron off heavier nuclei. It costs energy, but stars can\'t make these elements any other way.',
    color: 0xff7ce6,
  },
  // ---------------------------------------------------------------- Phase 2: stellar burning
  {
    id: 'cc', era: 'carbon', name: 'Carbon Burning', eq: '¹²C + ¹²C → ²⁰Ne + ⁴He',
    inputs: { c12: 2 }, outputs: { ne20: 1, he4: 1 }, q: 4.617, barrier: coulombBarrier(6, 12, 6, 12),
    baseRate: 0.3, baseCost: 3e25, growth: 1.2, unlock: 'massive', unlockText: 'Stardust perk: Massive Star',
    fact: 'Two carbon nuclei fuse at 600 million K. A star of 20 Suns burns its carbon in about 1,000 years, after 10 million years on hydrogen.',
    color: 0xff9f43,
  },
  {
    id: 'ccna', era: 'carbon', name: 'Carbon Burning (p branch)', eq: '¹²C + ¹²C → ²³Na + p',
    side: true, inputs: { c12: 2 }, outputs: { na23: 1 }, q: 2.241, barrier: coulombBarrier(6, 12, 6, 12),
    baseRate: 0.25, baseCost: 2e27, growth: 1.2, unlock: 'Ne', unlockText: 'Discover neon',
    fact: 'The same collision can split three ways. This branch makes almost all the sodium in the universe, including the salt in the sea.',
    color: 0xffd166,
  },
  {
    id: 'nalpha', era: 'helium', name: 'Fluorine Forge', eq: '¹⁴N + α → ¹⁸F → ¹⁸O, + p → ¹⁹F',
    side: true, inputs: { n14: 1, he4: 1 }, outputs: { f19: 1 }, q: 12.41, barrier: coulombBarrier(7, 14, 2, 4), pfed: true,
    baseRate: 0.02, baseCost: 6e27, growth: 1.2, unlock: 'Ne', unlockText: 'Discover neon',
    fact: 'Fluorine is fragile: protons destroy it easily, so it only survives if it is carried out of the hot zone quickly, as happens in pulsing giant stars.',
    color: 0xb2f2bb,
  },
  {
    id: 'nealpha', era: 'neon', name: 'Neon Burning', eq: '²⁰Ne + ⁴He → ²⁴Mg + γ',
    inputs: { ne20: 1, he4: 1 }, outputs: { mg24: 1 }, q: 9.316, barrier: coulombBarrier(10, 20, 2, 4),
    baseRate: 0.25, baseCost: 3e28, growth: 1.2, unlock: 'Ne', unlockText: 'Discover neon',
    fact: 'At 1.2 billion K, gamma rays knock alphas off neon, and other neon nuclei catch them. Net result: neon becomes magnesium and oxygen.',
    color: 0xff6b6b,
  },
  {
    id: 'mgp', era: 'neon', name: 'Mg–Al Cycle', eq: '²⁶Mg + p → ²⁷Al + γ',
    side: true, inputs: { mg24: 1 }, outputs: { al27: 1 }, q: 8.271, barrier: coulombBarrier(12, 26, 1, 1), pfed: true,
    baseRate: 0.05, baseCost: 3e30, growth: 1.2, unlock: 'Mg', unlockText: 'Discover magnesium',
    fact: 'Its radioactive cousin ²⁶Al glows at 1.809 MeV across the whole Milky Way: proof that the galaxy is still making new elements today.',
    color: 0xced4da,
  },
  {
    id: 'oo', era: 'oxygen', name: 'Oxygen Burning', eq: '¹⁶O + ¹⁶O → ²⁸Si + ⁴He',
    inputs: { o16: 2 }, outputs: { si28: 1, he4: 1 }, q: 9.594, barrier: coulombBarrier(8, 16, 8, 16),
    baseRate: 0.2, baseCost: 2e31, growth: 1.21, unlock: 'Mg', unlockText: 'Discover magnesium',
    fact: 'At 2 billion K oxygen fuses with itself. A massive star burns through its oxygen in under a year.',
    color: 0x74c0fc,
  },
  {
    id: 'oop', era: 'oxygen', name: 'Oxygen Burning (p branch)', eq: '¹⁶O + ¹⁶O → ³¹P + p',
    side: true, inputs: { o16: 2 }, outputs: { p31: 1 }, q: 7.678, barrier: coulombBarrier(8, 16, 8, 16),
    baseRate: 0.15, baseCost: 3e33, growth: 1.21, unlock: 'Si', unlockText: 'Discover silicon',
    fact: 'Every phosphorus atom in your DNA was made in the last months of a massive star\'s life.',
    color: 0xffa8a8,
  },
  {
    id: 'sialpha', era: 'oxygen', name: 'Silicon Alpha Capture', eq: '²⁸Si + ⁴He → ³²S + γ',
    inputs: { si28: 1, he4: 1 }, outputs: { s32: 1 }, q: 6.948, barrier: coulombBarrier(14, 28, 2, 4),
    baseRate: 0.2, baseCost: 9e33, growth: 1.21, unlock: 'Si', unlockText: 'Discover silicon',
    fact: 'The first rung of the alpha ladder. From here every step adds one helium nucleus: 2 protons and 2 neutrons.',
    color: 0xfcc419,
  },
  {
    id: 'sp', era: 'oxygen', name: 'Sulfur Proton Capture', eq: '³⁴S + p → ³⁵Cl + γ',
    side: true, inputs: { s32: 1 }, outputs: { cl35: 1 }, q: 6.371, barrier: coulombBarrier(16, 34, 1, 1), pfed: true,
    baseRate: 0.04, baseCost: 1e36, growth: 1.21, unlock: 'S', unlockText: 'Discover sulfur',
    fact: 'Odd-numbered elements like chlorine are rarer than their even neighbours: they sit off the main alpha ladder.',
    color: 0x8ce99a,
  },
  {
    id: 'salpha', era: 'silicon', name: 'Sulfur Alpha Capture', eq: '³²S + ⁴He → ³⁶Ar + γ',
    inputs: { s32: 1, he4: 1 }, outputs: { ar36: 1 }, q: 6.639, barrier: coulombBarrier(16, 32, 2, 4),
    baseRate: 0.2, baseCost: 3e36, growth: 1.22, unlock: 'S', unlockText: 'Discover sulfur',
    fact: 'Silicon burning is not really fusion of silicon: gamma rays shatter some nuclei and the freed alphas climb the ladder on the rest.',
    color: 0xd0bfff,
  },
  {
    id: 'arp', era: 'silicon', name: 'Argon Proton Capture', eq: '³⁸Ar + p → ³⁹K + γ',
    side: true, inputs: { ar36: 1 }, outputs: { k39: 1 }, q: 6.381, barrier: coulombBarrier(18, 38, 1, 1), pfed: true,
    baseRate: 0.04, baseCost: 6e38, growth: 1.22, unlock: 'Ar', unlockText: 'Discover argon',
    fact: 'Bananas are slightly radioactive because a tiny share of potassium is ⁴⁰K, half-life 1.25 billion years.',
    color: 0xe599f7,
  },
  {
    id: 'aralpha', era: 'silicon', name: 'Argon Alpha Capture', eq: '³⁶Ar + ⁴He → ⁴⁰Ca + γ',
    inputs: { ar36: 1, he4: 1 }, outputs: { ca40: 1 }, q: 7.040, barrier: coulombBarrier(18, 36, 2, 4),
    baseRate: 0.2, baseCost: 2e39, growth: 1.22, unlock: 'Ar', unlockText: 'Discover argon',
    fact: '⁴⁰Ca is "doubly magic": 20 protons and 20 neutrons both fill complete nuclear shells, so it is unusually stable.',
    color: 0xf8f9fa,
  },
  {
    id: 'cap', era: 'silicon', name: 'Calcium Proton Capture', eq: '⁴⁴Ca + p → ⁴⁵Sc + γ',
    side: true, inputs: { ca40: 1 }, outputs: { sc45: 1 }, q: 6.890, barrier: coulombBarrier(20, 44, 1, 1), pfed: true,
    baseRate: 0.03, baseCost: 3e41, growth: 1.22, unlock: 'Ca', unlockText: 'Discover calcium',
    fact: 'Mendeleev predicted scandium in 1871 as "eka-boron" from a gap in his table. It was found 8 years later.',
    color: 0x99e9f2,
  },
  {
    id: 'caalpha', era: 'silicon', name: 'Calcium Alpha Capture', eq: '⁴⁰Ca + ⁴He → ⁴⁴Ti + γ',
    inputs: { ca40: 1, he4: 1 }, outputs: { ti44: 1 }, q: 5.127, barrier: coulombBarrier(20, 40, 2, 4),
    baseRate: 0.18, baseCost: 1e42, growth: 1.23, unlock: 'Ca', unlockText: 'Discover calcium',
    fact: 'Telescopes have seen the gamma-ray glow of ⁴⁴Ti in the remnant of Cassiopeia A, made in a supernova 350 years ago.',
    color: 0xadb5bd,
  },
  {
    id: 'tip', era: 'silicon', name: 'Titanium Proton Capture', eq: '⁵⁰Ti + p → ⁵¹V + γ',
    side: true, inputs: { ti44: 1 }, outputs: { v51: 1 }, q: 8.062, barrier: coulombBarrier(22, 50, 1, 1), pfed: true,
    baseRate: 0.03, baseCost: 2e44, growth: 1.23, unlock: 'Ti', unlockText: 'Discover titanium',
    fact: 'Vanadium was discovered twice: in 1801, then dismissed as impure chromium, and again in 1830.',
    color: 0x63e6be,
  },
  {
    id: 'tialpha', era: 'silicon', name: 'Titanium Alpha Capture', eq: '⁴⁴Ti + ⁴He → ⁴⁸Cr + γ',
    inputs: { ti44: 1, he4: 1 }, outputs: { cr48: 1 }, q: 7.696, barrier: coulombBarrier(22, 44, 2, 4),
    baseRate: 0.16, baseCost: 9e44, growth: 1.23, unlock: 'Ti', unlockText: 'Discover titanium',
    fact: 'The ladder only climbs because silicon burning lasts about a day. Any longer and the star would have stopped making these nuclei.',
    color: 0xff8787,
  },
  {
    id: 'crp', era: 'silicon', name: 'Chromium Proton Capture', eq: '⁵⁴Cr + p → ⁵⁵Mn + γ',
    side: true, inputs: { cr48: 1 }, outputs: { mn55: 1 }, q: 8.067, barrier: coulombBarrier(24, 54, 1, 1), pfed: true,
    baseRate: 0.03, baseCost: 2e47, growth: 1.23, unlock: 'Cr', unlockText: 'Discover chromium',
    fact: 'Much of the universe\'s manganese comes from white dwarfs that explode as type Ia supernovae.',
    color: 0xffc9c9,
  },
  {
    id: 'cralpha', era: 'silicon', name: 'The Last Rung', eq: '⁴⁸Cr + 2 ⁴He → ⁵⁶Ni (via ⁵²Fe)',
    inputs: { cr48: 1, he4: 2 }, outputs: { ni56: 1 }, q: 15.94, barrier: coulombBarrier(24, 48, 2, 4),
    baseRate: 0.14, baseCost: 1e48, growth: 1.24, unlock: 'Cr', unlockText: 'Discover chromium',
    fact: 'Stars make nickel-56, not iron. It decays to cobalt-56 in 6 days and to iron-56 in 77 more. The iron in your blood was nickel first.',
    color: 0xe8590c,
  },
  // Phase 3: neutron sources. Their neutrons are captured on the Chart of Nuclides (core/sprocess).
  {
    id: 'n13c', era: 'sprocess', name: '¹³C Pocket', eq: '¹²C + p → ¹³C;  ¹³C + α → ¹⁶O + n',
    inputs: { c12: 1, he4: 1 }, outputs: { n: 1, o16: 1 }, q: 2.216, barrier: coulombBarrier(6, 13, 2, 4), stellar: true,
    baseRate: 2e10, baseCost: 1e38, growth: 1.22, unlock: 'sprocess', unlockText: 'Star Ladder: Neutron Capture',
    fact: 'In red giants a thin layer of protons mixes into the carbon-rich shell and makes carbon-13. Its alpha captures release a slow, steady drizzle of neutrons: the main s-process, which makes half of all elements beyond iron.',
    color: 0x9aa8ff,
  },
  {
    id: 'n22ne', era: 'sprocess', name: '²²Ne Burner', eq: '¹⁴N + 2α → ²²Ne;  ²²Ne + α → ²⁵Mg + n',
    inputs: { n14: 1, he4: 3 }, outputs: { n: 1, mg24: 1 }, q: -0.478, barrier: coulombBarrier(10, 22, 2, 4), stellar: true,
    baseRate: 1.2e10, baseCost: 3e41, growth: 1.22, unlock: 'Zn', unlockText: 'Discover zinc',
    fact: 'Needs 300 million kelvin: it fires in the helium flashes of giant stars and in the cores of massive ones. It costs energy, but the dense burst of neutrons it releases pushes nuclei past the branch points instead of waiting for them to decay.',
    color: 0x6fd6ff,
  },
  // Phase 4: fission
  {
    id: 'oklo', era: 'actinides', name: 'Oklo Pile', eq: '²³⁵U + n → 2 fragments + 2.4 n',
    inputs: {}, outputs: { n: 2.4 }, q: 200, barrier: 0, stellar: true,
    baseRate: 2e12, baseCost: 1e52, growth: 1.25, unlock: 'U', unlockText: 'Discover uranium',
    fact: 'Two billion years ago, uranium-235 was 3.7% of natural uranium: enough for groundwater in Gabon to start a chain reaction. Oklo ran on and off for a few hundred thousand years. It was found in 1972 from a tiny shortfall of uranium-235 in the ore. Burns your uranium-235 stock above the reserve.',
    color: 0xb2f25c,
  },
];

/**
 * Stellar-burning reactions get pricier per unlock tier on top of their listed base
 * cost: one lever to stretch or squeeze the climb from neon to iron.
 */
export const TIER_EXP = 0.4;
const TIER: Record<string, number> = { Ne: 1, Mg: 2, Si: 3, S: 4, Ar: 5, Ca: 6, Ti: 7, Cr: 8 };
for (const c of CHANNELS) if (c.unlock && TIER[c.unlock]) c.baseCost *= Math.pow(10, TIER_EXP * TIER[c.unlock]);

export const CHANNEL_BY_ID = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<ChannelId, ChannelDef>;

/** Share of the carbon stock per second that a running CNO cycle parks as nitrogen-14. */
export const CNO_C_TO_N = 0.02;
