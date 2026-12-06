import { CHANDRA, coreMass } from '../core/rules';
export { ACH_BONUS } from '../core/rules';
import type { GameState } from '../core/state';
import { EXPERIMENTS } from '../core/experiments';
import { RESEARCH } from './research';
import { ALL_CELLS } from './nuclides';
import { chartedCells } from '../core/sprocess';
import { equilibrium } from '../core/chains';
import { R_ONLY } from './actinides';

export type AchCat = 'elements' | 'energy' | 'reactor' | 'collider' | 'hands' | 'stars' | 'lab' | 'nuclides';

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  cat: AchCat;
  /** a real-world note shown once it's earned */
  fact?: string;
  test: (s: GameState) => boolean;
}

export const ACH_CATS: { id: AchCat; name: string }[] = [
  { id: 'elements', name: 'Elements' },
  { id: 'energy', name: 'Energy' },
  { id: 'reactor', name: 'Reactions' },
  { id: 'collider', name: 'Collider' },
  { id: 'hands', name: 'Hands-on' },
  { id: 'stars', name: 'Stars' },
  { id: 'lab', name: 'Lab' },
  { id: 'nuclides', name: 'Nuclides' },
];

const has = (s: GameState, ...syms: string[]) => syms.every((x) => s.discovered.includes(x));
const maxLevel = (s: GameState) => Math.max(0, ...Object.values(s.channels));
const totalLevels = (s: GameState) => Object.values(s.channels).reduce((a, b) => a + b, 0);
const maxComp = (s: GameState) => Math.max(0, ...s.slots.map((x) => x?.l ?? 0));
const recruited = (s: GameState) => Object.values(s.scientists).filter((l) => l > 0).length;
const perkLevels = (s: GameState) => Object.values(s.perks).reduce((a, b) => a + b, 0);

export const ACHIEVEMENTS: AchievementDef[] = [
  // elements
  { id: 'he', cat: 'elements', name: 'Alpha Particle', desc: 'Discover helium', test: (s) => has(s, 'He'),
    fact: 'Helium was found in the Sun’s spectrum in 1868, 27 years before anyone isolated it on Earth.' },
  { id: 'c', cat: 'elements', name: 'Life’s Backbone', desc: 'Discover carbon', test: (s) => has(s, 'C'),
    fact: 'Fred Hoyle predicted the 7.65 MeV carbon resonance in 1953 because we exist: without it, stars make almost no carbon.' },
  { id: 'o', cat: 'elements', name: 'Deep Breath', desc: 'Discover oxygen', test: (s) => has(s, 'O'),
    fact: 'Oxygen is the third most abundant element in the universe, after hydrogen and helium.' },
  { id: 'libeb', cat: 'elements', name: 'Cosmic Debris', desc: 'Discover lithium, beryllium and boron', test: (s) => has(s, 'Li', 'Be', 'B'),
    fact: 'Stars destroy Li, Be and B rather than make them. Almost all of it was chipped off heavier nuclei by cosmic rays.' },
  { id: 'ne', cat: 'elements', name: 'Neon Lights', desc: 'Discover neon', test: (s) => has(s, 'Ne') },
  { id: 'si', cat: 'elements', name: 'Silicon Valley', desc: 'Discover silicon', test: (s) => has(s, 'Si'),
    fact: 'Silicon burning in a massive star lasts about a day. Then the core is iron.' },
  { id: 'ca', cat: 'elements', name: 'Strong Bones', desc: 'Discover calcium', test: (s) => has(s, 'Ca') },
  { id: 'fe', cat: 'elements', name: 'The Iron Wall', desc: 'Discover iron', test: (s) => has(s, 'Fe'),
    fact: 'Iron-56 sits near the peak of binding energy: fusing it costs energy instead of releasing it.' },
  { id: 'el10', cat: 'elements', name: 'Chemistry Set', desc: 'Discover 10 elements', test: (s) => s.discovered.length >= 10 },
  { id: 'el20', cat: 'elements', name: 'Lab Coat', desc: 'Discover 20 elements', test: (s) => s.discovered.length >= 20 },
  { id: 'el28', cat: 'elements', name: 'Stellar Forge', desc: 'Discover every element up to nickel', test: (s) => s.discovered.length >= 28 },

  // energy (lifetime)
  { id: 'e12', cat: 'energy', name: 'Tera Firma', desc: 'Make 1 TeV in total', test: (s) => s.lifetimeEnergy >= 1e12,
    fact: 'The LHC collides protons at 6.8 TeV each.' },
  { id: 'e15', cat: 'energy', name: 'Peta Power', desc: 'Make 1 PeV in total', test: (s) => s.lifetimeEnergy >= 1e15 },
  { id: 'e20', cat: 'energy', name: 'Oh-My-God', desc: 'Make 320 EeV in total', test: (s) => s.lifetimeEnergy >= 3.2e20,
    fact: 'In 1991 a single cosmic-ray particle hit Utah carrying 320 EeV: the energy of a well-thrown baseball.' },
  { id: 'e24', cat: 'energy', name: 'Yotta Go', desc: 'Make 1 YeV in total', test: (s) => s.lifetimeEnergy >= 1e24 },
  { id: 'e30', cat: 'energy', name: 'Quetta Scale', desc: 'Make 1 QeV in total', test: (s) => s.lifetimeEnergy >= 1e30,
    fact: 'Quetta (10³⁰) is the newest SI prefix, added in 2022.' },
  { id: 'e40', cat: 'energy', name: 'Off the Scale', desc: 'Make 10⁴⁰ eV in total', test: (s) => s.lifetimeEnergy >= 1e40 },
  { id: 'e50', cat: 'energy', name: 'A Day of Sunshine', desc: 'Make 2×10⁵⁰ eV in total', test: (s) => s.lifetimeEnergy >= 2e50,
    fact: 'That is roughly what the Sun radiates in one day.' },

  // reactions
  { id: 'lv10', cat: 'reactor', name: 'Warm-up', desc: 'Get any reaction to level 10', test: (s) => maxLevel(s) >= 10 },
  { id: 'lv100', cat: 'reactor', name: 'Centurion', desc: 'Get any reaction to level 100', test: (s) => maxLevel(s) >= 100 },
  { id: 'lv500', cat: 'reactor', name: 'Overdrive', desc: 'Get any reaction to level 500', test: (s) => maxLevel(s) >= 500 },
  { id: 'lvsum', cat: 'reactor', name: 'Mass Production', desc: 'Own 2,000 reaction levels at once', test: (s) => totalLevels(s) >= 2000 },
  { id: 'mole', cat: 'reactor', name: 'One Mole', desc: 'Run 6.02×10²³ reactions in total', test: (s) => s.stats.reactions >= 6.022e23,
    fact: 'Avogadro’s number: about how many atoms are in 12 grams of carbon-12.' },
  { id: 'mole2', cat: 'reactor', name: 'Stellar Throughput', desc: 'Run 10⁴⁰ reactions in total', test: (s) => s.stats.reactions >= 1e40 },

  // collider
  { id: 'full', cat: 'collider', name: 'Full House', desc: 'Fill every slot on the Booster', test: (s) => s.slots.slice(0, 12).every((x) => x) },
  { id: 'comp50', cat: 'collider', name: 'Superconducting', desc: 'Upgrade a component to level 50', test: (s) => maxComp(s) >= 50 },
  { id: 'comp200', cat: 'collider', name: 'Field Strength', desc: 'Upgrade a component to level 200', test: (s) => maxComp(s) >= 200 },
  { id: 'ring2', cat: 'collider', name: 'Zoom Out', desc: 'Bring the Synchrotron online', test: (s) => s.rings >= 2,
    fact: 'CERN chains its machines the same way: Linac → Booster → PS → SPS → LHC.' },
  { id: 'quench', cat: 'collider', name: 'Quench!', desc: 'Overheat a magnet into a quench', test: (s) => s.stats.quenches >= 1,
    fact: 'A quench in 2008 damaged 53 LHC magnets nine days after first beam.' },

  // hands-on
  { id: 'tap100', cat: 'hands', name: 'Trigger Finger', desc: 'Fire 100 bunches by hand', test: (s) => s.stats.taps >= 100 },
  { id: 'tap2k', cat: 'hands', name: 'Beam Jockey', desc: 'Fire 2,000 bunches by hand', test: (s) => s.stats.taps >= 2000 },
  { id: 'combo', cat: 'hands', name: 'In the Pocket', desc: 'Reach a ×15 resonance combo', test: (s) => s.bestCombo >= 15 },
  { id: 'hoyle1', cat: 'hands', name: 'Fred Would Be Proud', desc: 'Hit a perfect Hoyle resonance', test: (s) => s.stats.hoylePerfect >= 1 },
  { id: 'hoyle25', cat: 'hands', name: 'Resonant', desc: 'Hit 25 perfect Hoyle resonances', test: (s) => s.stats.hoylePerfect >= 25 },
  { id: 'exo1', cat: 'hands', name: 'Something Strange', desc: 'Catch an exotic particle', test: (s) => s.stats.exotics >= 1 },
  { id: 'exo25', cat: 'hands', name: 'Particle Zoo', desc: 'Catch 25 exotic particles', test: (s) => s.stats.exotics >= 25,
    fact: 'By the 1960s physicists had found so many particles they called it the particle zoo, until quarks explained it.' },

  // stars
  { id: 'col1', cat: 'stars', name: 'Core Collapse', desc: 'Collapse a star', test: (s) => s.collapses >= 1 },
  { id: 'col5', cat: 'stars', name: 'Star Cycle', desc: 'Collapse 5 stars', test: (s) => s.collapses >= 5 },
  { id: 'col25', cat: 'stars', name: 'Stellar Nursery', desc: 'Collapse 25 stars', test: (s) => s.collapses >= 25 },
  { id: 'sd1k', cat: 'stars', name: 'Stardust Memories', desc: 'Earn 1,000 Stardust in total', test: (s) => s.totalStardust >= 1e3 },
  { id: 'sd1m', cat: 'stars', name: 'Star Stuff', desc: 'Earn 1M Stardust in total', test: (s) => s.totalStardust >= 1e6,
    fact: '“We are made of star stuff.” Carl Sagan, Cosmos, 1980.' },
  { id: 'perk25', cat: 'stars', name: 'Constellation', desc: 'Own 25 star perk levels', test: (s) => perkLevels(s) >= 25 },
  { id: 'chandra', cat: 'stars', name: 'Chandrasekhar Limit', desc: 'Grow an iron core to 1.44 M☉', test: (s) => coreMass(s) >= CHANDRA,
    fact: 'Subrahmanyan Chandrasekhar worked out the limit aged 19, on a ship to England in 1930.' },

  // lab
  { id: 'res10', cat: 'lab', name: 'Grad Student', desc: 'Own 10 research nodes in one run', test: (s) => s.research.length >= 10 },
  { id: 'resall', cat: 'lab', name: 'Tenure', desc: 'Own every research node in one run', test: (s) => s.research.length >= RESEARCH.length },
  { id: 'sci3', cat: 'lab', name: 'Dream Team', desc: 'Recruit 3 scientists', test: (s) => recruited(s) >= 3 },
  { id: 'sci8', cat: 'lab', name: 'Nobel Committee', desc: 'Recruit 8 scientists', test: (s) => recruited(s) >= 8 },
  { id: 'paper', cat: 'lab', name: 'Published', desc: 'Publish a paper', test: (s) => s.papers >= 1 },
  { id: 'paper10', cat: 'lab', name: 'Peer Reviewed', desc: 'Publish 10 papers', test: (s) => s.papers >= 10 },
  { id: 'exp1', cat: 'lab', name: 'Mad Scientist', desc: 'Complete an Experiment', test: (s) => Object.keys(s.expDone).length >= 1 },
  { id: 'expall', cat: 'lab', name: 'Control Group', desc: 'Complete every Experiment', test: (s) => EXPERIMENTS.every((e) => s.expDone[e.id] !== undefined) },
  { id: 'daily7', cat: 'lab', name: 'Lab Routine', desc: 'Play 7 Daily Experiments', test: (s) => s.daily.history.length >= 7 },

  // nuclides (Phase 3)
  { id: 'cu', cat: 'nuclides', name: 'Past the Wall', desc: 'Discover copper', test: (s) => has(s, 'Cu'),
    fact: 'Fusion stops at iron. Everything heavier was built one captured neutron at a time, or in a neutron-star merger.' },
  { id: 'sr', cat: 'nuclides', name: 'First Peak', desc: 'Discover strontium', test: (s) => has(s, 'Sr'),
    fact: 'Strontium-88 has 50 neutrons, a magic number. It barely catches more, so the s-process piles up there.' },
  { id: 'tc', cat: 'nuclides', name: 'Merrill’s Star', desc: 'Discover technetium', test: (s) => has(s, 'Tc'),
    fact: 'Paul Merrill saw technetium in red giants in 1952. With no stable isotope, it had to be freshly made.' },
  { id: 'ba', cat: 'nuclides', name: 'Barium Star', desc: 'Discover barium', test: (s) => has(s, 'Ba'),
    fact: 'Barium stars got their barium from a companion that died as an AGB star and dumped s-process matter on them.' },
  { id: 'au', cat: 'nuclides', name: 'Fool’s Gold', desc: 'Discover gold', test: (s) => has(s, 'Au'),
    fact: 'The s-process makes only about 6% of the gold in the Solar System. The rest came from neutron-star mergers.' },
  { id: 'pb', cat: 'nuclides', name: 'Doubly Magic', desc: 'Discover lead', test: (s) => has(s, 'Pb'),
    fact: 'Lead-208 has 82 protons and 126 neutrons, both magic numbers: one of the most stable nuclei there is.' },
  { id: 'bi', cat: 'nuclides', name: 'End of the Line', desc: 'Discover bismuth', test: (s) => has(s, 'Bi'),
    fact: 'Bismuth-209 is the heaviest nucleus the s-process can make. Its next capture sends it round the Pb–Bi cycle.' },
  { id: 'po', cat: 'nuclides', name: 'The Pb–Bi Cycle', desc: 'Discover polonium', test: (s) => has(s, 'Po'),
    fact: 'Marie Curie named polonium after Poland in 1898. Its alpha decay kept the Lunokhod rovers warm on the Moon.' },
  { id: 'chart50', cat: 'nuclides', name: 'Cartographer', desc: 'Chart 50 isotopes', test: (s) => chartedCells(s) >= 50 },
  { id: 'chart150', cat: 'nuclides', name: 'Valley of Stability', desc: 'Chart 150 isotopes', test: (s) => chartedCells(s) >= 150 },
  { id: 'chartall', cat: 'nuclides', name: 'Segrè Chart', desc: `Chart all ${ALL_CELLS} isotopes on the s-process path`, test: (s) => chartedCells(s) >= ALL_CELLS,
    fact: 'Charts of Z against N are often called Segrè charts, after Emilio Segrè, who co-discovered technetium in 1937.' },
  { id: 'hot', cat: 'nuclides', name: 'Hot Cell', desc: 'Seal an isotope into the Hot Cell', test: (s) => Object.keys(s.hot).length > 0,
    fact: 'Voyager 1 still runs on plutonium-238 decay heat, launched in 1977.' },
  { id: 'el83', cat: 'elements', name: 'Heavy Metal', desc: 'Discover every element up to bismuth', test: (s) => s.discovered.length >= 83 },
  // Phase 4: supernovae, the r-process and decay chains
  { id: 'nova', cat: 'stars', name: 'Core Bounce', desc: 'Go Supernova', test: (s) => s.supernovae >= 1,
    fact: 'The iron core of a massive star collapses in under a second, from the size of the Earth to about 20 km across.' },
  { id: 'lighthouse', cat: 'stars', name: 'Lighthouse', desc: 'Leave a neutron star behind', test: (s) => s.remnants.some((r) => r.k === 'ns'),
    fact: 'A neutron star packs more than the Sun\'s mass into a city-sized ball. A teaspoon of it would weigh about a billion tonnes.' },
  { id: 'horizon', cat: 'stars', name: 'Event Horizon', desc: 'Leave a black hole behind', test: (s) => s.remnants.some((r) => r.k === 'bh'),
    fact: 'Cygnus X-1, found in 1964, was the first black hole most astronomers accepted. Stephen Hawking bet against it, and paid up in 1990.' },
  { id: 'novas5', cat: 'stars', name: 'Remnant Field', desc: 'Go Supernova 5 times', test: (s) => s.supernovae >= 5 },
  { id: 'cosmochron', cat: 'elements', name: 'Cosmochronometer', desc: 'Discover thorium and uranium', test: (s) => has(s, 'Th', 'U'),
    fact: 'The thorium-to-uranium ratio in the old star CS 31082-001 dates it to about 14 billion years: a clock built from the r-process.' },
  { id: 'rarest', cat: 'elements', name: 'Rarest of All', desc: 'Discover astatine', test: (s) => has(s, 'At'),
    fact: 'At any moment the whole Earth crust holds well under a gram of astatine. No one has ever seen a visible amount of it.' },
  { id: 'solar', cat: 'nuclides', name: 'Solar Pattern', desc: `Chart all ${R_ONLY.length} r-only isotopes`, test: (s) => s.rcharted.length >= R_ONLY.length,
    fact: 'Subtract the s-process from the Sun\'s abundances and three r-process peaks remain, at mass 80, 130 and 195.' },
  { id: 'foolsgold', cat: 'nuclides', name: 'Fool\'s Gold Redeemed', desc: 'Chart the r-process path past gold', test: (s) => s.rcharted.includes('¹⁹⁸Pt'),
    fact: 'The s-process makes about 6% of the gold in the Solar System. The rest is r-process gold.' },
  { id: 'secular', cat: 'nuclides', name: 'Secular Equilibrium', desc: 'Grow protactinium to within 1% of equilibrium', test: (s) => { const e = equilibrium(s, 'Pa'); return e > 0 && (s.chain.Pa ?? 0) >= 0.99 * e; },
    fact: 'At equilibrium each daughter decays exactly as fast as it is made, so every member of a chain has the same activity.' },
  { id: 'livepu', cat: 'nuclides', name: 'Live Plutonium', desc: 'Hold 10¹⁸ atoms of plutonium-244', test: (s) => s.act.pu244 >= 1e18,
    fact: 'Live plutonium-244 has been found in deep-sea crust: fresh r-process matter that reached Earth in the last few million years.' },
  { id: 'oklo', cat: 'reactor', name: 'Natural Reactor', desc: 'Run the Oklo Pile', test: (s) => (s.channels.oklo ?? 0) > 0,
    fact: 'Oklo\'s reactors ran on and off for a few hundred thousand years: groundwater moderated them, and boiled off when they ran too hot.' },
];

export const ACH_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Achievements the state now meets but hasn't been credited with. */
export function newAchievements(s: GameState): string[] {
  const got: string[] = [];
  for (const a of ACHIEVEMENTS) if (!s.achievements.includes(a.id) && a.test(s)) got.push(a.id);
  return got;
}
