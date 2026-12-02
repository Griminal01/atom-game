// All 118 elements. Masses are standard atomic weights (mass number of the
// longest-lived isotope in brackets for elements with no stable isotope).
// `origin` is the dominant cosmic source of the element, after the
// "where your elements came from" nucleosynthesis periodic table.

export type Category =
  | 'nonmetal' | 'noble' | 'alkali' | 'alkaline' | 'metalloid' | 'halogen'
  | 'post' | 'transition' | 'lanthanide' | 'actinide' | 'unknown';

export type Origin =
  | 'bigbang' | 'cosmic' | 'lowmass' | 'massive' | 'whitedwarf' | 'merger'
  | 'decay' | 'synthetic';

export interface ElementDef {
  z: number;
  sym: string;
  name: string;
  mass: string;
  cat: Category;
  origin: Origin;
  fact: string;
  /** grid column 1..18, row 1..10 (rows 9/10 are the f-block) */
  col: number;
  row: number;
}

type Raw = [string, string, string, Category, Origin, string];

const RAW: Raw[] = [
  ['H', 'Hydrogen', '1.008', 'nonmetal', 'bigbang', 'About 74% of all normal matter in the universe is hydrogen, nearly all of it made in the first three minutes after the Big Bang.'],
  ['He', 'Helium', '4.0026', 'noble', 'bigbang', 'Discovered in the Sun\'s spectrum during an 1868 eclipse, 27 years before anyone found it on Earth.'],
  ['Li', 'Lithium', '6.94', 'alkali', 'cosmic', 'Most stars destroy lithium rather than make it. Much of it comes from the Big Bang and from cosmic rays smashing heavier nuclei.'],
  ['Be', 'Beryllium', '9.0122', 'alkaline', 'cosmic', 'Beryllium-8 falls apart in about 10⁻¹⁶ s. That instability is the "beryllium bottleneck" that nearly stops stars from making carbon.'],
  ['B', 'Boron', '10.81', 'metalloid', 'cosmic', 'Almost all boron is made by cosmic-ray spallation, high-energy protons chipping fragments off carbon, nitrogen and oxygen in space.'],
  ['C', 'Carbon', '12.011', 'nonmetal', 'lowmass', 'Fred Hoyle predicted a 7.65 MeV excited state of carbon-12 in 1953 because without it we could not exist. It was found experimentally soon after.'],
  ['N', 'Nitrogen', '14.007', 'nonmetal', 'lowmass', 'In the CNO cycle the slowest step is a proton hitting nitrogen-14, so stars running it slowly turn their carbon into nitrogen.'],
  ['O', 'Oxygen', '15.999', 'nonmetal', 'massive', 'The third most abundant element in the universe. Your body is about 65% oxygen by mass.'],
  ['F', 'Fluorine', '18.998', 'halogen', 'lowmass', 'Its cosmic origin is still debated. Asymptotic giant branch stars and neutrino spallation in supernovae are both candidates.'],
  ['Ne', 'Neon', '20.180', 'noble', 'massive', 'Made in massive stars during carbon burning. Neon signs glow red-orange from excited neon atoms.'],
  ['Na', 'Sodium', '22.990', 'alkali', 'massive', 'The bright yellow D-lines of sodium were among the first spectral lines ever catalogued, by Fraunhofer in 1814.'],
  ['Mg', 'Magnesium', '24.305', 'alkaline', 'massive', 'Every chlorophyll molecule has a magnesium atom at its heart.'],
  ['Al', 'Aluminium', '26.982', 'post', 'massive', 'Radioactive aluminium-26 glows in gamma rays across the Milky Way, live proof that stars are making elements right now.'],
  ['Si', 'Silicon', '28.085', 'metalloid', 'massive', 'Silicon burning is the final stage in a massive star\'s core. It lasts about a day before the core collapses.'],
  ['P', 'Phosphorus', '30.974', 'nonmetal', 'massive', 'First isolated in 1669 by Hennig Brand, who boiled down about 1,500 gallons of urine looking for the philosopher\'s stone.'],
  ['S', 'Sulfur', '32.06', 'nonmetal', 'massive', 'Made in oxygen burning. Io, Jupiter\'s volcanic moon, is painted yellow and orange by sulfur compounds.'],
  ['Cl', 'Chlorine', '35.45', 'halogen', 'massive', 'The two stable isotopes, ³⁵Cl and ³⁷Cl, are why chlorine\'s atomic weight is an awkward 35.45.'],
  ['Ar', 'Argon', '39.95', 'noble', 'massive', 'Almost 1% of Earth\'s air is argon, mostly argon-40 from the decay of potassium-40 in rocks.'],
  ['K', 'Potassium', '39.098', 'alkali', 'massive', 'Potassium-40 decay is one of the main heat sources keeping Earth\'s interior hot.'],
  ['Ca', 'Calcium', '40.078', 'alkaline', 'massive', 'Calcium-48 is so neutron-rich that it is the favourite beam for making superheavy elements.'],
  ['Sc', 'Scandium', '44.956', 'transition', 'massive', 'Mendeleev predicted it as "eka-boron" in 1871. It was found eight years later, matching his predictions.'],
  ['Ti', 'Titanium', '47.867', 'transition', 'massive', 'Radioactive titanium-44 from Supernova 1987A powered its afterglow for decades.'],
  ['V', 'Vanadium', '50.942', 'transition', 'whitedwarf', 'Named after Vanadís, a Norse goddess of beauty, because of its many colourful compounds.'],
  ['Cr', 'Chromium', '51.996', 'transition', 'whitedwarf', 'Rubies are red and emeralds are green because of traces of chromium.'],
  ['Mn', 'Manganese', '54.938', 'transition', 'whitedwarf', 'Mostly forged in Type Ia supernovae, white dwarfs that exceed the Chandrasekhar limit and detonate.'],
  ['Fe', 'Iron', '55.845', 'transition', 'whitedwarf', 'The iron wall. Nuclei around iron and nickel are the most tightly bound, so fusing past them costs energy instead of releasing it.'],
  ['Co', 'Cobalt', '58.933', 'transition', 'whitedwarf', 'Supernova light curves fade at the pace of nickel-56 → cobalt-56 → iron-56 decay.'],
  ['Ni', 'Nickel', '58.693', 'transition', 'whitedwarf', 'Nickel-62 has the highest binding energy per nucleon of any nucleus, slightly higher than iron-56.'],
  ['Cu', 'Copper', '63.546', 'transition', 'massive', 'Used by humans for about 10,000 years. The Statue of Liberty is green because its copper skin has oxidised.'],
  ['Zn', 'Zinc', '65.38', 'transition', 'massive', 'Zinc-70 beams were used to make copernicium (element 112) in 1996.'],
  ['Ga', 'Gallium', '69.723', 'post', 'massive', 'Melts at 29.8 °C, so it will melt in your hand. Mendeleev predicted it as "eka-aluminium".'],
  ['Ge', 'Germanium', '72.630', 'metalloid', 'massive', 'The first transistor in 1947 was made of germanium. Ultra-pure germanium crystals are now used as gamma-ray detectors.'],
  ['As', 'Arsenic', '74.922', 'metalloid', 'massive', 'It has only one stable isotope, arsenic-75.'],
  ['Se', 'Selenium', '78.971', 'nonmetal', 'massive', 'Named after the Moon (Greek "selene") because it was found alongside tellurium, which is named after the Earth.'],
  ['Br', 'Bromine', '79.904', 'halogen', 'massive', 'One of only two elements that are liquid at room temperature. The other is mercury.'],
  ['Kr', 'Krypton', '83.798', 'noble', 'massive', 'From 1960 to 1983 the metre was defined by an orange spectral line of krypton-86.'],
  ['Rb', 'Rubidium', '85.468', 'alkali', 'massive', 'Rubidium atoms were used to make the first Bose-Einstein condensate in 1995.'],
  ['Sr', 'Strontium', '87.62', 'alkaline', 'lowmass', 'Strontium was detected in the kilonova GW170817, the first element seen being made in a neutron star merger.'],
  ['Y', 'Yttrium', '88.906', 'transition', 'lowmass', 'One of four elements named after Ytterby, a single village in Sweden.'],
  ['Zr', 'Zirconium', '91.224', 'transition', 'lowmass', 'Nearly transparent to neutrons, so it is used to clad nuclear fuel rods.'],
  ['Nb', 'Niobium', '92.906', 'transition', 'lowmass', 'Niobium-titanium superconducting wire bends the beams in the LHC and in MRI scanners.'],
  ['Mo', 'Molybdenum', '95.95', 'transition', 'lowmass', 'Bombarding molybdenum produced technetium in 1937, the first artificially made element.'],
  ['Tc', 'Technetium', '[98]', 'transition', 'synthetic', 'It has no stable isotopes, yet it was seen in red giant spectra in 1952, proving stars make heavy elements right now.'],
  ['Ru', 'Ruthenium', '101.07', 'transition', 'merger', 'Named after Ruthenia, the Latin name for Russia.'],
  ['Rh', 'Rhodium', '102.91', 'transition', 'merger', 'One of the rarest and most valuable precious metals. It has a single stable isotope.'],
  ['Pd', 'Palladium', '106.42', 'transition', 'merger', 'Can absorb up to 900 times its own volume of hydrogen gas.'],
  ['Ag', 'Silver', '107.87', 'transition', 'merger', 'Silver has the highest electrical and thermal conductivity of any element.'],
  ['Cd', 'Cadmium', '112.41', 'transition', 'lowmass', 'Cadmium soaks up neutrons, so it is used in reactor control rods.'],
  ['In', 'Indium', '114.82', 'post', 'lowmass', 'A thin layer of indium tin oxide makes your phone\'s touchscreen conductive.'],
  ['Sn', 'Tin', '118.71', 'post', 'lowmass', 'Tin has 10 stable isotopes, the most of any element, thanks to its "magic" 50 protons.'],
  ['Sb', 'Antimony', '121.76', 'metalloid', 'merger', 'Ancient Egyptians used antimony sulfide as kohl eyeliner.'],
  ['Te', 'Tellurium', '127.60', 'metalloid', 'merger', 'Tellurium-128 has a half-life of about 2.2 × 10²⁴ years, the longest ever measured.'],
  ['I', 'Iodine', '126.90', 'halogen', 'merger', 'Mendeleev placed iodine after tellurium despite its lower weight. He was right, because atomic number is what counts.'],
  ['Xe', 'Xenon', '131.29', 'noble', 'merger', 'Xenon ion thrusters propel spacecraft such as Dawn, which visited Vesta and Ceres.'],
  ['Cs', 'Caesium', '132.91', 'alkali', 'merger', 'The second is defined by 9,192,631,770 oscillations of a caesium-133 atom.'],
  ['Ba', 'Barium', '137.33', 'alkaline', 'lowmass', 'Barium stars are polluted by s-process material from a companion star. That is how astronomers found the s-process happening.'],
  ['La', 'Lanthanum', '138.91', 'lanthanide', 'lowmass', 'The name comes from Greek for "to lie hidden", because it was so hard to separate from other rare earths.'],
  ['Ce', 'Cerium', '140.12', 'lanthanide', 'lowmass', 'The most abundant rare earth. A rod of it sparks when scraped, which is why it is used in lighter flints.'],
  ['Pr', 'Praseodymium', '140.91', 'lanthanide', 'merger', 'Its green salts gave it the name "green twin".'],
  ['Nd', 'Neodymium', '144.24', 'lanthanide', 'merger', 'Neodymium magnets are the strongest permanent magnets, used in motors, speakers and wind turbines.'],
  ['Pm', 'Promethium', '[145]', 'lanthanide', 'synthetic', 'The only lanthanide with no stable isotope. It is named after Prometheus, who stole fire from the gods.'],
  ['Sm', 'Samarium', '150.36', 'lanthanide', 'merger', 'The first element named after a person, the mining engineer Vasili Samarsky-Bykhovets.'],
  ['Eu', 'Europium', '151.96', 'lanthanide', 'merger', 'Astronomers use europium as the classic tracer of the r-process. Euro banknotes use its red glow as an anti-forgery feature.'],
  ['Gd', 'Gadolinium', '157.25', 'lanthanide', 'merger', 'Gadolinium has the highest thermal-neutron capture cross-section of any stable element.'],
  ['Tb', 'Terbium', '158.93', 'lanthanide', 'merger', 'Another Ytterby element. Terbium gives green phosphors their glow.'],
  ['Dy', 'Dysprosium', '162.50', 'lanthanide', 'merger', 'The name means "hard to get at" in Greek.'],
  ['Ho', 'Holmium', '164.93', 'lanthanide', 'merger', 'Holmium has the highest magnetic moment of any natural element.'],
  ['Er', 'Erbium', '167.26', 'lanthanide', 'merger', 'Erbium-doped fibre amplifiers boost the light signals carrying the internet under the oceans.'],
  ['Tm', 'Thulium', '168.93', 'lanthanide', 'merger', 'Named after Thule, the mythical far north.'],
  ['Yb', 'Ytterbium', '173.05', 'lanthanide', 'merger', 'Ytterbium optical clocks are so precise they would lose less than a second over the age of the universe.'],
  ['Lu', 'Lutetium', '174.97', 'lanthanide', 'merger', 'Named after Lutetia, the Roman name for Paris.'],
  ['Hf', 'Hafnium', '178.49', 'transition', 'lowmass', 'Hiding inside zirconium ores, it was not found until 1923, in Copenhagen (Latin: Hafnia).'],
  ['Ta', 'Tantalum', '180.95', 'transition', 'lowmass', 'Tantalum-180m is the rarest stable nuclide in nature and has never been seen to decay.'],
  ['W', 'Tungsten', '183.84', 'transition', 'lowmass', 'It has the highest melting point of any metal, 3,422 °C.'],
  ['Re', 'Rhenium', '186.21', 'transition', 'merger', 'Rhenium-187 decay to osmium is used to date meteorites.'],
  ['Os', 'Osmium', '190.23', 'transition', 'merger', 'The densest naturally occurring element, at 22.59 g/cm³.'],
  ['Ir', 'Iridium', '192.22', 'transition', 'merger', 'A worldwide iridium-rich clay layer 66 million years old points to the asteroid that ended the dinosaurs.'],
  ['Pt', 'Platinum', '195.08', 'transition', 'merger', 'Forged mostly in neutron star collisions. One merger can make several Earth masses of platinum.'],
  ['Au', 'Gold', '196.97', 'transition', 'merger', 'All the gold ever mined would fit in a cube about 22 m on a side.'],
  ['Hg', 'Mercury', '200.59', 'transition', 'lowmass', 'Superconductivity was discovered in mercury in 1911, when Onnes cooled it to 4.2 K.'],
  ['Tl', 'Thallium', '204.38', 'post', 'lowmass', 'Named after the Greek "thallos", a green shoot, for its bright green spectral line.'],
  ['Pb', 'Lead', '207.2', 'post', 'lowmass', 'Lead-208 is doubly magic, with 82 protons and 126 neutrons. It is where the s-process piles up.'],
  ['Bi', 'Bismuth', '208.98', 'post', 'lowmass', 'Long thought stable, bismuth-209 was found in 2003 to decay with a half-life of about 2 × 10¹⁹ years.'],
  ['Po', 'Polonium', '[209]', 'post', 'decay', 'Discovered by Marie and Pierre Curie in 1898 and named after Marie\'s homeland, Poland.'],
  ['At', 'Astatine', '[210]', 'halogen', 'decay', 'The rarest naturally occurring element. Less than a gram exists in Earth\'s crust at any time.'],
  ['Rn', 'Radon', '[222]', 'noble', 'decay', 'A radioactive gas that seeps from granite. It is the second leading cause of lung cancer.'],
  ['Fr', 'Francium', '[223]', 'alkali', 'decay', 'Discovered in 1939 by Marguerite Perey, the last element found in nature.'],
  ['Ra', 'Radium', '[226]', 'alkaline', 'decay', 'Once added to toothpaste and glow-in-the-dark paint, until its dangers became tragically clear.'],
  ['Ac', 'Actinium', '[227]', 'actinide', 'decay', 'It glows pale blue in the dark from its intense radioactivity.'],
  ['Th', 'Thorium', '232.04', 'actinide', 'merger', 'Thorium-232 has a 14-billion-year half-life, longer than the age of the universe.'],
  ['Pa', 'Protactinium', '231.04', 'actinide', 'decay', 'Co-discovered by Lise Meitner, who later explained nuclear fission.'],
  ['U', 'Uranium', '238.03', 'actinide', 'merger', 'Natural nuclear reactors ran at Oklo in Gabon about 2 billion years ago.'],
  ['Np', 'Neptunium', '[237]', 'actinide', 'synthetic', 'The first transuranium element, made in 1940 at Berkeley by bombarding uranium with neutrons.'],
  ['Pu', 'Plutonium', '[244]', 'actinide', 'synthetic', 'Plutonium-238 RTGs power Voyager 1, still sending data from interstellar space.'],
  ['Am', 'Americium', '[243]', 'actinide', 'synthetic', 'A tiny amount of americium-241 sits inside most household smoke detectors.'],
  ['Cm', 'Curium', '[247]', 'actinide', 'synthetic', 'Named after Marie and Pierre Curie. Curium-244 powered alpha spectrometers on Mars rovers.'],
  ['Bk', 'Berkelium', '[247]', 'actinide', 'synthetic', 'Berkelium-249 targets were used to make tennessine (element 117).'],
  ['Cf', 'Californium', '[251]', 'actinide', 'synthetic', 'Californium-249 plus calcium-48 made oganesson, the heaviest element known.'],
  ['Es', 'Einsteinium', '[252]', 'actinide', 'synthetic', 'First found in the debris of the first hydrogen bomb test, Ivy Mike, in 1952.'],
  ['Fm', 'Fermium', '[257]', 'actinide', 'synthetic', 'The heaviest element that can be made by neutron capture. Beyond it, the "fermium gap" blocks the way.'],
  ['Md', 'Mendelevium', '[258]', 'actinide', 'synthetic', 'First made in 1955, one atom at a time: just 17 atoms in total.'],
  ['No', 'Nobelium', '[259]', 'actinide', 'synthetic', 'Its discovery was contested between Sweden, the USA and the USSR for decades.'],
  ['Lr', 'Lawrencium', '[266]', 'actinide', 'synthetic', 'Named after Ernest Lawrence, inventor of the cyclotron.'],
  ['Rf', 'Rutherfordium', '[267]', 'transition', 'synthetic', 'The first transactinide element, made in the Cold War "Transfermium Wars".'],
  ['Db', 'Dubnium', '[268]', 'transition', 'synthetic', 'Named after Dubna, Russia, home of the Joint Institute for Nuclear Research.'],
  ['Sg', 'Seaborgium', '[269]', 'transition', 'synthetic', 'Named while Glenn Seaborg was still alive. He could write his address in element symbols.'],
  ['Bh', 'Bohrium', '[270]', 'transition', 'synthetic', 'Made at GSI Darmstadt in 1981 by cold fusion of bismuth and chromium.'],
  ['Hs', 'Hassium', '[269]', 'transition', 'synthetic', 'Named after the German state of Hesse, home of GSI.'],
  ['Mt', 'Meitnerium', '[278]', 'transition', 'synthetic', 'Named after Lise Meitner, who explained nuclear fission but was left out of the Nobel Prize.'],
  ['Ds', 'Darmstadtium', '[281]', 'transition', 'synthetic', 'Made in 1994 by firing nickel-62 at lead-208.'],
  ['Rg', 'Roentgenium', '[282]', 'transition', 'synthetic', 'Named after Wilhelm Röntgen, discoverer of X-rays.'],
  ['Cn', 'Copernicium', '[285]', 'transition', 'synthetic', 'Relativistic effects may make it behave like a volatile noble metal, possibly a liquid at room temperature.'],
  ['Nh', 'Nihonium', '[286]', 'post', 'synthetic', 'RIKEN fired zinc at bismuth for nine years to see just three atoms of nihonium.'],
  ['Fl', 'Flerovium', '[289]', 'post', 'synthetic', 'With 114 protons it sits near the predicted "island of stability".'],
  ['Mc', 'Moscovium', '[290]', 'post', 'synthetic', 'Made by firing calcium-48 at americium-243.'],
  ['Lv', 'Livermorium', '[293]', 'post', 'synthetic', 'Named after Lawrence Livermore National Laboratory.'],
  ['Ts', 'Tennessine', '[294]', 'halogen', 'synthetic', 'Making it needed 22 mg of berkelium-249, which took 250 days of reactor time at Oak Ridge.'],
  ['Og', 'Oganesson', '[294]', 'noble', 'synthetic', 'Only about five atoms have ever been detected. It is named after Yuri Oganessian, only the second person to have an element named after them while alive.'],
];

function gridPos(z: number): { col: number; row: number } {
  if (z === 1) return { col: 1, row: 1 };
  if (z === 2) return { col: 18, row: 1 };
  const small = (start: number, row: number) => {
    const i = z - start;
    return { col: i < 2 ? i + 1 : i + 11, row };
  };
  if (z <= 10) return small(3, 2);
  if (z <= 18) return small(11, 3);
  if (z <= 36) return { col: z - 18, row: 4 };
  if (z <= 54) return { col: z - 36, row: 5 };
  const heavy = (start: number, row: number, fRow: number) => {
    const i = z - start; // 0-based within period
    if (i < 2) return { col: i + 1, row };
    if (i < 17) return { col: i + 1, row: fRow }; // f-block: cols 3..17
    return { col: i - 13, row };
  };
  if (z <= 86) return heavy(55, 6, 9);
  return heavy(87, 7, 10);
}

export const ELEMENTS: ElementDef[] = RAW.map(([sym, name, mass, cat, origin, fact], i) => ({
  z: i + 1, sym, name, mass, cat, origin, fact, ...gridPos(i + 1),
}));

export const ELEMENT_BY_SYM: Record<string, ElementDef> = Object.fromEntries(
  ELEMENTS.map((e) => [e.sym, e]),
);

export const CATEGORY_COLOR: Record<Category, string> = {
  nonmetal: '#4dffb8',
  noble: '#c78bff',
  alkali: '#ff6b6b',
  alkaline: '#ffa94d',
  metalloid: '#63e6be',
  halogen: '#74c0fc',
  post: '#a5d8ff',
  transition: '#ffd43b',
  lanthanide: '#ff8cc6',
  actinide: '#ff6fa8',
  unknown: '#adb5bd',
};

export const ORIGIN_LABEL: Record<Origin, string> = {
  bigbang: 'Big Bang',
  cosmic: 'Cosmic-ray spallation',
  lowmass: 'Dying low-mass stars',
  massive: 'Exploding massive stars',
  whitedwarf: 'Exploding white dwarfs',
  merger: 'Merging neutron stars',
  decay: 'Radioactive decay',
  synthetic: 'Made by humans',
};
