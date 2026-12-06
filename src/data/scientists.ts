import type { Mods } from '../core/mods';
import type { GameState } from '../core/state';
import { CHANNELS } from './channels';

const STELLAR = CHANNELS.filter((c) => ['carbon', 'neon', 'oxygen'].includes(c.era)).map((c) => c.id);
const SILICON = CHANNELS.filter((c) => c.era === 'silicon').map((c) => c.id);

export interface ScientistDef {
  id: string;
  name: string;
  years: string;
  title: string;
  bio: string;
  color: string;
  initials: string;
  recruitQuarks: number;
  /** element that must be discovered before they will join (lifetime) */
  unlock?: string;
  /** joins on something other than an element (checked on the main run) */
  unlockIf?: (s: GameState) => boolean;
  /** what `unlockIf` waits for, for the locked card */
  unlockText?: string;
  /** data cost to reach level L+1 */
  levelCost: (level: number) => number;
  /** highest level they can be trained to (none: no cap) */
  max?: number;
  perk: (level: number) => string;
  apply: (m: Mods, level: number) => void;
}

export const SCIENTISTS: ScientistDef[] = [
  {
    id: 'ulam', name: 'Stanisław Ulam', years: '1909–1984', title: 'Monte Carlo',
    bio: 'Recovering from an illness in 1946, he wondered what the odds of winning a game of solitaire were, and realised it was quicker to deal a few hundred hands than to work it out. With von Neumann at Los Alamos that became the Monte Carlo method: run the experiment many times on paper and see what happens. He judges your reactions the same way.',
    color: '#ffa94d', initials: 'SU', recruitQuarks: 5, max: 5,
    levelCost: (l) => [0, 80, 400, 3000, 15000][l] ?? Infinity,
    perk: (l) => [
      'Marks the best-value reaction ⚡',
      '⚡ + the fastest step to the next element ★',
      '⚡ ★ + Buy best · auto-buy by payback',
      '⚡ ★ + Buy best · auto-buy can chase ★',
      '⚡ ★ + Buy best · chase · plans & builds new reactions',
    ][Math.min(5, l) - 1],
    apply: (m, l) => { m.advisor = Math.max(m.advisor, l); },
  },
  {
    id: 'bethe', name: 'Hans Bethe', years: '1906–2005', title: 'Stellar Energy',
    bio: 'Worked out in 1938–39 how stars shine: the pp-chain and the CNO cycle. Nobel Prize 1967.',
    color: '#5cc8ff', initials: 'HB', recruitQuarks: 10,
    levelCost: (l) => 50 * Math.pow(3, l),
    perk: (l) => `pp Fusion & CNO ×${(1 + 0.5 * l).toFixed(1)}`,
    apply: (m, l) => { m.channel.cno *= 1 + 0.5 * l; m.channel.pp *= 1 + 0.5 * l; },
  },
  {
    id: 'hoyle', name: 'Fred Hoyle', years: '1915–2001', title: 'The Resonance',
    bio: 'Predicted the 7.65 MeV state of carbon-12 because life exists. Co-author of the famous B²FH paper on element origins.',
    color: '#7cf2c8', initials: 'FH', recruitQuarks: 15,
    levelCost: (l) => 80 * Math.pow(3, l),
    perk: (l) => `Triple-alpha ×${(1 + 0.5 * l).toFixed(1)}, Hoyle window +${10 * l}%`,
    apply: (m, l) => { m.channel.alpha3 *= 1 + 0.5 * l; m.hoyleWindow *= 1 + 0.1 * l; m.hoyleReward *= 1 + 0.2 * l; },
  },
  {
    id: 'eddington', name: 'Arthur Eddington', years: '1882–1944', title: 'The Internal Constitution',
    bio: 'Proposed in 1920 that stars shine by fusing hydrogen into helium, two decades before anyone knew how. Also confirmed Einstein’s bending of starlight in 1919.',
    color: '#ffd166', initials: 'AE', recruitQuarks: 12, unlock: 'C',
    levelCost: (l) => 120 * Math.pow(3, l),
    perk: (l) => `All energy ×${(1 + 0.25 * l).toFixed(2)}`,
    apply: (m, l) => { m.energy *= 1 + 0.25 * l; },
  },
  {
    id: 'payne', name: 'Cecilia Payne-Gaposchkin', years: '1900–1979', title: 'Stars Are Hydrogen',
    bio: 'Her 1925 thesis showed stars are made almost entirely of hydrogen and helium, against the consensus of the day. Later the first woman to head a Harvard department.',
    color: '#ff8fab', initials: 'CP', recruitQuarks: 18, unlock: 'O',
    levelCost: (l) => 200 * Math.pow(3, l),
    perk: (l) => `Ion Source ×${(1 + 0.4 * l).toFixed(1)}, offline cap +${l} h`,
    apply: (m, l) => { m.channel.source *= 1 + 0.4 * l; m.offlineCapH += l; },
  },
  {
    id: 'lawrence', name: 'Ernest Lawrence', years: '1901–1958', title: 'The Cyclotron',
    bio: 'Built the first cyclotron in 1931, small enough to hold in one hand. Every big accelerator since owes something to it. Lawrencium (103) is named after him.',
    color: '#9b8cff', initials: 'EL', recruitQuarks: 20, unlock: 'Ne',
    levelCost: (l) => 400 * Math.pow(3, l),
    perk: (l) => `Component costs −${Math.round((1 - Math.pow(0.88, l)) * 100)}%, RF ×${(1 + 0.2 * l).toFixed(1)}`,
    apply: (m, l) => { m.compDiscount *= Math.pow(0.88, l); m.rf *= 1 + 0.2 * l; },
  },
  {
    id: 'adams', name: 'John Adams', years: '1920–1984', title: 'The Engineer',
    bio: 'Never went to university: he learned his trade on wartime radar, then built accelerators at Harwell. At CERN he led the Proton Synchrotron, the most powerful in the world when it reached 28 GeV in 1959, and later the Super Proton Synchrotron. Twice CERN\'s Director-General.',
    color: '#74c0fc', initials: 'JA', recruitQuarks: 15, unlock: 'Ne', max: 3,
    levelCost: (l) => (l === 1 ? 1500 : 15000),
    perk: (l) => ['Blueprint · Rebuild · Survey', 'Blueprint · Auto-rebuild · Survey', 'Blueprint · Auto-rebuild · Survey · Optimise'][Math.min(3, l) - 1],
    apply: (m, l) => { m.engineer = Math.max(m.engineer, l); },
  },
  {
    id: 'burbidge', name: 'Margaret Burbidge', years: '1919–2020', title: 'B²FH',
    bio: 'First author of the 1957 B²FH paper that mapped how stars build every element. Fought for years for women to use the telescopes she needed.',
    color: '#4fd1c5', initials: 'MB', recruitQuarks: 25, unlock: 'Mg',
    levelCost: (l) => 800 * Math.pow(3, l),
    perk: (l) => `Carbon, neon & oxygen burning ×${(1 + 0.6 * l).toFixed(1)}`,
    apply: (m, l) => { for (const c of STELLAR) m.channel[c] *= 1 + 0.6 * l; },
  },
  {
    id: 'fowler', name: 'William Fowler', years: '1911–1995', title: 'Nuclear Astrophysics',
    bio: 'Measured stellar reaction rates in the Kellogg lab at Caltech, turning B²FH into numbers. Nobel Prize 1983.',
    color: '#f4a261', initials: 'WF', recruitQuarks: 30, unlock: 'Si',
    levelCost: (l) => 1500 * Math.pow(3, l),
    perk: (l) => `Silicon burning ×${(1 + 0.6 * l).toFixed(1)}, Coulomb barriers −${Math.round((1 - Math.pow(0.97, l)) * 100)}%`,
    apply: (m, l) => { for (const c of SILICON) m.channel[c] *= 1 + 0.6 * l; m.barrier *= Math.pow(0.97, l); },
  },
  {
    id: 'chandra', name: 'Subrahmanyan Chandrasekhar', years: '1910–1995', title: 'The Limit',
    bio: 'Worked out on a ship to England, aged 19, that no white dwarf can be heavier than about 1.44 Suns. Ridiculed by Eddington; vindicated by the Nobel Prize in 1983.',
    color: '#e76f51', initials: 'SC', recruitQuarks: 40, unlock: 'Ca',
    levelCost: (l) => 3000 * Math.pow(3, l),
    perk: (l) => `Photodisintegration −${Math.round((1 - 1 / (1 + 0.08 * l)) * 100)}%, Stardust ×${(1 + 0.1 * l).toFixed(1)}`,
    apply: (m, l) => { m.photo /= 1 + 0.08 * l; m.stardust *= 1 + 0.1 * l; },
  },
  // Phase 3: the s-process
  {
    id: 'merrill', name: 'Paul Merrill', years: '1887–1961', title: 'Technetium Stars',
    bio: 'In 1952 he found technetium lines in the spectra of red giants. Technetium has no stable isotope, so those stars had to be making it: the first proof that elements are being built right now.',
    color: '#b197fc', initials: 'PM', recruitQuarks: 50, unlock: 'Tc',
    levelCost: (l) => 6000 * Math.pow(3, l),
    perk: (l) => `¹³C Pocket & ²²Ne Burner ×${(1 + 0.5 * l).toFixed(1)}`,
    apply: (m, l) => { m.channel.n13c *= 1 + 0.5 * l; m.channel.n22ne *= 1 + 0.5 * l; },
  },
  {
    id: 'cameron', name: 'Alastair Cameron', years: '1925–2005', title: 'The Chalk River Report',
    bio: 'Working alone at Chalk River in Canada in 1957, he reached the same picture of element-building as B²FH. He later proposed that the Moon formed in a giant impact.',
    color: '#63e6be', initials: 'AC', recruitQuarks: 60, unlock: 'Sr',
    levelCost: (l) => 10000 * Math.pow(3, l),
    perk: (l) => `Seed pool kept +${4 * l}%, capture ×${(1 + 0.15 * l).toFixed(2)}`,
    apply: (m, l) => { m.seedKeep += 0.04 * l; m.capture *= 1 + 0.15 * l; },
  },
  {
    id: 'clayton', name: 'Donald Clayton', years: '1935–2020', title: 'The σN Curve',
    bio: 'In 1961, with Fowler and colleagues, he showed how the s-process abundances follow from neutron exposure and cross-sections alone. He also predicted that supernovae would glow in the gamma rays of cobalt-56.',
    color: '#ffa8a8', initials: 'DC', recruitQuarks: 75, unlock: 'Ba',
    levelCost: (l) => 20000 * Math.pow(3, l),
    perk: (l) => `Capture ×${(1 + 0.25 * l).toFixed(2)}, poisons −${Math.round((1 - Math.pow(0.9, l)) * 100)}%, decay heat ×${(1 + 0.5 * l).toFixed(1)}`,
    apply: (m, l) => { m.capture *= 1 + 0.25 * l; m.poison *= Math.pow(0.9, l); m.decay *= 1 + 0.5 * l; },
  },
  // Phase 4: supernovae and the actinides
  {
    id: 'bell', name: 'Jocelyn Bell Burnell', years: 'b. 1943', title: 'Little Green Men',
    bio: 'As a Cambridge PhD student in 1967 she spotted a "bit of scruff" on 100 feet of chart paper: a radio pulse every 1.34 seconds. It was the first pulsar, a spinning neutron star. The Nobel Prize went to her supervisor.',
    color: '#74c0fc', initials: 'JB', recruitQuarks: 90, unlockIf: (s) => s.remnants.some((r) => r.k === 'ns'), unlockText: 'a neutron-star remnant',
    levelCost: (l) => 4e4 * Math.pow(3, l),
    perk: (l) => `Pulsar branch ×${(1 + 0.25 * l).toFixed(2)} as strong`,
    apply: (m, l) => { m.pulsarBoost *= 1 + 0.25 * l; },
  },
  {
    id: 'schwarzschild', name: 'Karl Schwarzschild', years: '1873–1916', title: 'The Radius',
    bio: 'Found the first exact solution of Einstein\'s equations in 1915, while serving as an artillery officer on the Russian front. It describes a black hole. He died of an illness caught at the front a few months later.',
    color: '#9775fa', initials: 'KS', recruitQuarks: 90, unlockIf: (s) => s.remnants.some((r) => r.k === 'bh'), unlockText: 'a black-hole remnant',
    levelCost: (l) => 4e4 * Math.pow(3, l),
    perk: (l) => `Accretion branch ×${(1 + 0.25 * l).toFixed(2)} as strong`,
    apply: (m, l) => { m.accretionBoost *= 1 + 0.25 * l; },
  },
  {
    id: 'fermi', name: 'Enrico Fermi', years: '1901–1954', title: 'Chicago Pile-1',
    bio: 'Slowed neutrons with paraffin in Rome in 1934 and thought he had made elements 93 and 94. On 2 December 1942, under a Chicago football stand, his pile of graphite and uranium went critical: the first man-made chain reaction.',
    color: '#ffd43b', initials: 'EF', recruitQuarks: 100, unlock: 'U',
    levelCost: (l) => 6e4 * Math.pow(3, l),
    perk: (l) => `Oklo Pile ×${(1 + 0.5 * l).toFixed(1)}, capture ×${(1 + 0.1 * l).toFixed(1)}`,
    apply: (m, l) => { m.channel.oklo *= 1 + 0.5 * l; m.capture *= 1 + 0.1 * l; },
  },
  {
    id: 'meitner', name: 'Lise Meitner', years: '1878–1968', title: 'Fission',
    bio: 'Co-discovered protactinium-231 with Otto Hahn in 1917. Exiled from Berlin in 1938, she worked out with her nephew Otto Frisch, walking in the snow, that Hahn\'s uranium had split in two. Hahn alone got the Nobel Prize.',
    color: '#ff8787', initials: 'LM', recruitQuarks: 110, unlock: 'Pa',
    levelCost: (l) => 8e4 * Math.pow(3, l),
    perk: (l) => `Fission Stardust ×${(1 + 0.5 * l).toFixed(1)}, Oklo Pile ×${(1 + 0.3 * l).toFixed(1)}`,
    apply: (m, l) => { m.fission *= 1 + 0.5 * l; m.channel.oklo *= 1 + 0.3 * l; },
  },
  {
    id: 'curie', name: 'Marie Curie', years: '1867–1934', title: 'Radioactivity',
    bio: 'With Pierre Curie she found polonium and radium in 1898 by following their radioactivity through tonnes of pitchblende. The only person to win Nobel Prizes in two sciences. Her notebooks are still too radioactive to handle unshielded.',
    color: '#63e6be', initials: 'MC', recruitQuarks: 120, unlock: 'Ra',
    levelCost: (l) => 1e5 * Math.pow(3, l),
    perk: (l) => `Chain ingrowth ×${(1 + 0.25 * l).toFixed(2)}, chain heat ×${(1 + 0.2 * l).toFixed(1)}`,
    apply: (m, l) => { m.ingrowth *= 1 + 0.25 * l; m.chainHeat *= 1 + 0.2 * l; },
  },
  {
    id: 'perey', name: 'Marguerite Perey', years: '1909–1975', title: 'Element 87',
    bio: 'Hired at 19 as Marie Curie\'s lab assistant. In 1939, purifying actinium, she noticed a stray β activity: francium, the last element found in nature. She was the first woman elected to the French Academy of Sciences.',
    color: '#e599f7', initials: 'MP', recruitQuarks: 130, unlock: 'Fr',
    levelCost: (l) => 1.5e5 * Math.pow(3, l),
    perk: (l) => `Chain bars count ×${(1 + 0.1 * l).toFixed(1)}`,
    apply: (m, l) => { m.assay *= 1 + 0.1 * l; },
  },
];

export const SCIENTIST_BY_ID = Object.fromEntries(SCIENTISTS.map((s) => [s.id, s]));
