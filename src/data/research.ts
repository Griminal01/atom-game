import type { Mods } from '../core/mods';
import type { Feature } from './ladder';

export type Branch = 'magnets' | 'accel' | 'optics' | 'detect' | 'cryo' | 'theory' | 'auto' | 'neutron' | 'radiochem';

export interface ResearchDef {
  id: string;
  name: string;
  branch: Branch;
  desc: string;
  cost: number; // Data
  req: string[];
  /** position inside its branch block: x in 0..2, y = row */
  x: number;
  y: number;
  apply: (m: Mods) => void;
  /** a Star Ladder feature that must be open before this node can be bought */
  gate?: Feature;
}

export const BRANCHES: { id: Branch; name: string; blurb: string }[] = [
  { id: 'detect', name: 'Detection', blurb: 'More Data from every collision' },
  { id: 'magnets', name: 'Magnets', blurb: 'Bend harder, reach higher beam energy' },
  { id: 'accel', name: 'Acceleration', blurb: 'RF power and the ion source' },
  { id: 'optics', name: 'Beam Optics', blurb: 'Focus the beam: luminosity' },
  { id: 'cryo', name: 'Cryogenics', blurb: 'Cooling, heat and quenches' },
  { id: 'theory', name: 'Nuclear Theory', blurb: 'Reaction rates and barriers' },
  { id: 'auto', name: 'Automation', blurb: 'Let the control room run itself' },
  { id: 'neutron', name: 'Neutron Physics', blurb: 'The s-process: catch neutrons up the Chart' },
  { id: 'radiochem', name: 'Radiochemistry', blurb: 'Separate, count and burn the actinides' },
];

export const BRANCH_COLOR: Record<Branch, string> = {
  magnets: '#4d8bff', accel: '#ffa94d', optics: '#69db7c', detect: '#c77dff', cryo: '#66e3ff', theory: '#ffd43b', auto: '#ff8cc6', neutron: '#9aa8ff', radiochem: '#b2f25c',
};

export const RESEARCH: ResearchDef[] = [
  // ------------------------------------------------------------ detection
  { id: 'cloud', name: 'Cloud Chamber', branch: 'detect', x: 1, y: 0, cost: 100, req: [],
    desc: 'Detectors produce +60% Data. (Wilson, 1911)', apply: (m) => { m.detector *= 1.6; } },
  { id: 'scint', name: 'Scintillator Hodoscope', branch: 'detect', x: 0, y: 1, cost: 2000, req: ['cloud'],
    desc: 'Detectors +20%. Flashes of light time each particle.', apply: (m) => { m.detector *= 1.2; } },
  { id: 'bubble', name: 'Bubble Chamber', branch: 'detect', x: 1, y: 1, cost: 800, req: ['cloud'],
    desc: 'Data ×2. (Glaser, 1952)', apply: (m) => { m.data *= 2; } },
  { id: 'spark', name: 'Spark Chamber', branch: 'detect', x: 2, y: 1, cost: 4000, req: ['cloud'],
    desc: 'Data +10%, exotic particles appear 25% more often.', apply: (m) => { m.data *= 1.1; m.exoticFreq *= 1.25; } },
  { id: 'diag', name: 'Beam Diagnostics', branch: 'detect', x: 0, y: 2, cost: 3000, req: ['scint'],
    desc: 'Resonance timing window +40 ms.', apply: (m) => { m.comboWindowMs += 40; } },
  { id: 'trigger', name: 'Hardware Trigger', branch: 'detect', x: 2, y: 2, cost: 108000, req: ['spark'],
    desc: 'Data +15%: keep only the interesting collisions.', apply: (m) => { m.data *= 1.15; } },
  { id: 'wire', name: 'Wire Chambers', branch: 'detect', x: 1, y: 3, cost: 60000, req: ['bubble'],
    desc: 'Data ×2 and exotic particles appear 50% more often. (Charpak, 1968)', apply: (m) => { m.data *= 2; m.exoticFreq *= 1.5; } },
  { id: 'rich', name: 'Cherenkov Counters', branch: 'detect', x: 2, y: 3, cost: 1.08e6, req: ['trigger'],
    desc: 'Data +10%, exotics 30% more often. Identify particles by their light cone.', apply: (m) => { m.data *= 1.1; m.exoticFreq *= 1.3; } },
  { id: 'silicon', name: 'Silicon Tracker', branch: 'detect', x: 0, y: 4, cost: 7.2e6, req: ['wire', 'diag'],
    desc: 'Detectors +25%. Micron-precise tracks.', apply: (m) => { m.detector *= 1.25; } },
  { id: 'calor', name: 'Calorimetry', branch: 'detect', x: 2, y: 4, cost: 1.08e7, req: ['wire', 'rich'],
    desc: 'Data +15% and energy +5%: measure every MeV deposited.', apply: (m) => { m.data *= 1.15; m.energy *= 1.05; } },
  { id: 'grid', name: 'Worldwide Computing Grid', branch: 'detect', x: 1, y: 5, cost: 7.2e7, req: ['silicon', 'calor'],
    desc: 'Data ×1.4. 170 computing centres in 40 countries.', apply: (m) => { m.data *= 1.4; } },

  // ------------------------------------------------------------ magnets
  { id: 'copper', name: 'Water-Cooled Copper', branch: 'magnets', x: 1, y: 0, cost: 160, req: [],
    desc: 'Dipoles bend +30% harder.', apply: (m) => { m.dipole *= 1.3; } },
  { id: 'shims', name: 'Iron Yoke Shimming', branch: 'magnets', x: 0, y: 1, cost: 3000, req: ['copper'],
    desc: 'Dipoles +10%: a smoother field.', apply: (m) => { m.dipole *= 1.1; } },
  { id: 'combined', name: 'Combined-Function Magnets', branch: 'magnets', x: 2, y: 1, cost: 9000, req: ['copper'],
    desc: 'Dipoles +5% and quadrupoles +10%: bend and focus in one magnet.', apply: (m) => { m.dipole *= 1.05; m.quad *= 1.1; } },
  { id: 'nbti', name: 'NbTi Superconductor', branch: 'magnets', x: 1, y: 2, cost: 12000, req: ['shims', 'ln2'],
    desc: 'Dipoles ×2 and RF ×1.5. Superconducting: −20% heat.', apply: (m) => { m.dipole *= 2; m.rf *= 1.5; m.heat *= 0.8; } },
  { id: 'persist', name: 'Persistent-Current Mode', branch: 'magnets', x: 0, y: 3, cost: 480000, req: ['nbti'],
    desc: '−10% heat: the current circulates with no power supply at all.', apply: (m) => { m.heat *= 0.9; } },
  { id: 'nb3sn', name: 'Nb₃Sn Magnets', branch: 'magnets', x: 1, y: 3, cost: 160000, req: ['nbti', 'wire'],
    desc: 'Dipoles ×2, RF ×2. 11 T fields.', apply: (m) => { m.dipole *= 2; m.rf *= 2; } },
  { id: 'collars', name: 'Stainless Collars', branch: 'magnets', x: 2, y: 3, cost: 1.44e6, req: ['nbti'],
    desc: 'Dipoles +10%, quench chance −40%: the coils can\'t move under load.', apply: (m) => { m.dipole *= 1.1; m.quenchChance *= 0.6; } },
  { id: 'twin', name: 'Twin-Aperture Design', branch: 'magnets', x: 0, y: 4, cost: 1.8e7, req: ['persist'],
    desc: 'Dipoles +20%: both beams share one magnet, as in the LHC.', apply: (m) => { m.dipole *= 1.2; } },
  { id: 'fieldqc', name: 'Field Quality Control', branch: 'magnets', x: 2, y: 4, cost: 3e7, req: ['collars'],
    desc: 'Dipoles +10%, neighbour bonuses 10% stronger.', apply: (m) => { m.dipole *= 1.1; m.adjacency *= 1.1; } },
  { id: 'hts', name: 'REBCO HTS Tape', branch: 'magnets', x: 1, y: 5, cost: 1.44e8, req: ['nb3sn', 'superfluid'],
    desc: 'Dipoles ×1.5, −15% heat. High-temperature superconductor.', apply: (m) => { m.dipole *= 1.5; m.heat *= 0.85; } },

  // ------------------------------------------------------------ acceleration
  { id: 'klystron', name: 'Klystron Amplifiers', branch: 'accel', x: 1, y: 0, cost: 160, req: [],
    desc: 'RF cavities accelerate +30%.', apply: (m) => { m.rf *= 1.3; } },
  { id: 'drifttube', name: 'Drift Tube Linac', branch: 'accel', x: 0, y: 1, cost: 3000, req: ['klystron'],
    desc: 'RF +10%. (Wideröe, 1928)', apply: (m) => { m.rf *= 1.1; } },
  { id: 'bunch', name: 'Bunch Compression', branch: 'accel', x: 2, y: 1, cost: 600, req: ['klystron'],
    desc: 'Tapping fires denser bunches: tap rewards ×2.', apply: (m) => { m.tap *= 2; } },
  { id: 'cyclotron', name: 'Cyclotron Injector', branch: 'accel', x: 0, y: 2, cost: 24000, req: ['drifttube'],
    desc: 'Ion Source current +25%. (Lawrence, 1932)', apply: (m) => { m.channel.source *= 1.25; } },
  { id: 'srf', name: 'Superconducting RF', branch: 'accel', x: 1, y: 2, cost: 240000, req: ['drifttube', 'ln2'],
    desc: 'RF +30%. Niobium cavities, almost no losses.', apply: (m) => { m.rf *= 1.3; } },
  { id: 'stochastic', name: 'Stochastic Cooling', branch: 'accel', x: 2, y: 2, cost: 96000, req: ['bunch'],
    desc: 'Luminosity +10%, taps +50%. (van der Meer, Nobel 1984)', apply: (m) => { m.quad *= 1.1; m.tap *= 1.5; } },
  { id: 'harmonic', name: 'Harmonic Cavities', branch: 'accel', x: 0, y: 3, cost: 1.8e6, req: ['srf'],
    desc: 'RF +15%.', apply: (m) => { m.rf *= 1.15; } },
  { id: 'erl', name: 'Energy Recovery Linac', branch: 'accel', x: 1, y: 3, cost: 3e6, req: ['srf'],
    desc: 'Collider parts cost 10% less: spent beams hand their energy back.', apply: (m) => { m.compDiscount *= 0.9; } },
  { id: 'crab', name: 'Crab Cavities', branch: 'accel', x: 2, y: 3, cost: 6e6, req: ['stochastic', 'srf'],
    desc: 'Luminosity +15%: tilt the bunches so they meet head-on.', apply: (m) => { m.quad *= 1.15; } },
  { id: 'rfq', name: 'RFQ Injector', branch: 'accel', x: 0, y: 4, cost: 1.44e7, req: ['cyclotron', 'harmonic'],
    desc: 'Ion Source current +25%.', apply: (m) => { m.channel.source *= 1.25; } },
  { id: 'wakefield', name: 'Plasma Wakefield', branch: 'accel', x: 1, y: 5, cost: 1.2e8, req: ['erl', 'harmonic'],
    desc: 'RF ×1.5. Surf the beam on a wave in plasma.', apply: (m) => { m.rf *= 1.5; } },

  // ------------------------------------------------------------ beam optics
  { id: 'strongfocus', name: 'Strong Focusing', branch: 'optics', x: 1, y: 0, cost: 600, req: [],
    desc: 'Quadrupoles +60% luminosity. (Courant, Livingston & Snyder, 1952)', apply: (m) => { m.quad *= 1.6; } },
  { id: 'fodo', name: 'FODO Lattice', branch: 'optics', x: 0, y: 1, cost: 12000, req: ['strongfocus'],
    desc: 'Quadrupoles +15%: alternate focusing and defocusing.', apply: (m) => { m.quad *= 1.15; } },
  { id: 'sextupole', name: 'Sextupole Correction', branch: 'optics', x: 2, y: 1, cost: 15000, req: ['strongfocus'],
    desc: 'Neighbour bonuses 15% stronger.', apply: (m) => { m.adjacency *= 1.15; } },
  { id: 'tune', name: 'Betatron Tune Feedback', branch: 'optics', x: 1, y: 2, cost: 180000, req: ['fodo', 'sextupole'],
    desc: 'All reactions +5%: a steadier beam.', apply: (m) => { m.allRate *= 1.05; } },
  { id: 'lowbeta', name: 'Low-β Insertion', branch: 'optics', x: 0, y: 3, cost: 840000, req: ['tune'],
    desc: 'Squeeze the beam at the IP: IP detector bonus ×2 → ×2.5, quadrupoles +10%.', apply: (m) => { m.ipBonus += 0.5; m.quad *= 1.1; } },
  { id: 'collim', name: 'Collimation System', branch: 'optics', x: 2, y: 3, cost: 960000, req: ['tune'],
    desc: '−10% heat, quench chance −30%: scrape off the beam halo.', apply: (m) => { m.heat *= 0.9; m.quenchChance *= 0.7; } },
  { id: 'gamow', name: 'Gamow Peak Theory', branch: 'theory', x: 0, y: 1, cost: 2400, req: ['xsec'],
    desc: 'Quantum tunnelling: all Coulomb barriers −15%.', apply: (m) => { m.barrier *= 0.85; } },
  { id: 'level', name: 'Luminosity Levelling', branch: 'optics', x: 1, y: 4, cost: 9.6e6, req: ['lowbeta', 'collim'],
    desc: 'Quadrupoles +20%.', apply: (m) => { m.quad *= 1.2; } },
  { id: 'squeeze', name: 'Final-Focus Squeeze', branch: 'optics', x: 1, y: 5, cost: 6e7, req: ['level'],
    desc: 'Quadrupoles +30%, neighbour bonuses 10% stronger.', apply: (m) => { m.quad *= 1.3; m.adjacency *= 1.1; } },

  // ------------------------------------------------------------ cryogenics
  { id: 'ln2', name: 'Liquid Nitrogen', branch: 'cryo', x: 1, y: 0, cost: 900, req: [],
    desc: 'Cryo plants remove +50% heat. 77 K.', apply: (m) => { m.cryo *= 1.5; } },
  { id: 'mli', name: 'Multilayer Insulation', branch: 'cryo', x: 0, y: 1, cost: 7200, req: ['ln2'],
    desc: 'Cryo +15%: dozens of layers of aluminised film.', apply: (m) => { m.cryo *= 1.15; } },
  { id: 'shield', name: 'Thermal Shields', branch: 'cryo', x: 2, y: 1, cost: 12000, req: ['ln2'],
    desc: '−8% heat.', apply: (m) => { m.heat *= 0.92; } },
  { id: 'lhe', name: 'Liquid Helium', branch: 'cryo', x: 1, y: 2, cost: 10000, req: ['ln2'],
    desc: 'Cryo ×2. 4.2 K: quench chance halved.', apply: (m) => { m.cryo *= 2; m.quenchChance *= 0.5; } },
  { id: 'qdetect', name: 'Quench Detection', branch: 'cryo', x: 2, y: 2, cost: 360000, req: ['shield'],
    desc: 'Quench chance −40%: spot a resistive zone in milliseconds.', apply: (m) => { m.quenchChance *= 0.6; } },
  { id: 'recovery', name: 'Helium Recovery', branch: 'cryo', x: 0, y: 3, cost: 1.2e6, req: ['lhe'],
    desc: 'Cryo +15%, collider parts cost 7% less.', apply: (m) => { m.cryo *= 1.15; m.compDiscount *= 0.93; } },
  { id: 'superfluid', name: 'Superfluid He-II', branch: 'cryo', x: 1, y: 3, cost: 3.6e6, req: ['lhe'],
    desc: 'Cryo ×1.5. 1.9 K, colder than deep space.', apply: (m) => { m.cryo *= 1.5; } },
  { id: 'collins', name: 'Collins Liquefier', branch: 'cryo', x: 2, y: 3, cost: 1.8e6, req: ['lhe', 'shield'],
    desc: 'Cryo +20%. (Samuel Collins, 1946)', apply: (m) => { m.cryo *= 1.2; } },
  { id: 'cryocooler', name: 'Cryocoolers', branch: 'cryo', x: 1, y: 4, cost: 4.8e7, req: ['superfluid', 'recovery'],
    desc: 'Cryo ×1.5, −10% heat.', apply: (m) => { m.cryo *= 1.5; m.heat *= 0.9; } },

  // ------------------------------------------------------------ nuclear theory
  { id: 'xsec', name: 'Cross-Section Tables', branch: 'theory', x: 1, y: 0, cost: 1500, req: [],
    desc: 'All reactions +5%.', apply: (m) => { m.allRate *= 1.05; } },
  { id: 'semf', name: 'Semi-Empirical Mass Formula', branch: 'theory', x: 2, y: 1, cost: 36000, req: ['xsec'],
    desc: 'Energy +10%: binding energies from the liquid-drop model. (Weizsäcker, 1935)', apply: (m) => { m.energy *= 1.1; } },
  { id: 'hoylepred', name: 'Hoyle\'s Prediction', branch: 'theory', x: 1, y: 2, cost: 4000, req: ['xsec'],
    desc: 'Triple-alpha ×2 and a wider Hoyle window.', apply: (m) => { m.channel.alpha3 *= 2; m.hoyleWindow *= 1.25; } },
  { id: 'ppbranch', name: 'pp-Chain Branching', branch: 'theory', x: 0, y: 2, cost: 144000, req: ['gamow'],
    desc: 'pp Fusion and Deuteron Capture +25%.', apply: (m) => { m.channel.pp *= 1.25; m.channel.pd *= 1.25; } },
  { id: 'wkb', name: 'WKB Tunnelling', branch: 'theory', x: 0, y: 3, cost: 2.4e6, req: ['ppbranch'],
    desc: 'All Coulomb barriers −7%.', apply: (m) => { m.barrier *= 0.93; } },
  { id: 'he3res', name: '³He + ³He Rates', branch: 'theory', x: 1, y: 3, cost: 480000, req: ['hoylepred'],
    desc: 'Helium-3 Fusion +50%.', apply: (m) => { m.channel.he3 *= 1.5; } },
  { id: 'betheweiz', name: 'Bethe–Weizsäcker', branch: 'theory', x: 2, y: 3, cost: 30000, req: ['hoylepred', 'semf'],
    desc: 'CNO cycle ×2. (Bethe, 1939)', apply: (m) => { m.channel.cno *= 2; } },
  { id: 'shell', name: 'Nuclear Shell Model', branch: 'theory', x: 0, y: 4, cost: 2.4e7, req: ['wkb'],
    desc: 'Energy +15%: magic numbers. (Goeppert Mayer & Jensen, 1949)', apply: (m) => { m.energy *= 1.15; } },
  { id: 'alphacap', name: 'Alpha-Capture Rates', branch: 'theory', x: 1, y: 4, cost: 4.8e6, req: ['he3res', 'betheweiz'],
    desc: 'Alpha Capture +50%.', apply: (m) => { m.channel.calpha *= 1.5; } },
  { id: 'fowler', name: 'Fowler\'s Rate Tables', branch: 'theory', x: 2, y: 4, cost: 1.8e7, req: ['betheweiz'],
    desc: 'Triple-alpha and CNO +25%. (Fowler, Nobel 1983)', apply: (m) => { m.channel.alpha3 *= 1.25; m.channel.cno *= 1.25; } },
  { id: 'b2fh', name: 'B²FH Synthesis', branch: 'theory', x: 1, y: 5, cost: 2.4e8, req: ['alphacap', 'shell'],
    desc: 'All reactions +25%. Burbidge, Burbidge, Fowler & Hoyle, 1957.', apply: (m) => { m.allRate *= 1.25; } },

  // ------------------------------------------------------------ automation
  { id: 'logbook', name: 'Electronic Logbook', branch: 'auto', x: 1, y: 0, cost: 3000, req: [],
    desc: 'Offline earnings cap +1 h.', apply: (m) => { m.offlineCapH += 1; } },
  { id: 'autovent', name: 'Quench Protection', branch: 'auto', x: 0, y: 1, cost: 18000, req: ['logbook', 'lhe'],
    desc: 'Quenched magnets vent themselves automatically.', apply: (m) => { m.autoVent = true; } },
  { id: 'plc', name: 'PLC Sequencer', branch: 'auto', x: 1, y: 1, cost: 300000, req: ['logbook'], gate: 'automation',
    desc: 'AUTO-BUY: levels your built reactions evenly, lowest level first, keeping a 70% energy reserve. Toggle it on the Reactor tab.', apply: (m) => { m.autoBuy = true; } },
  { id: 'scada', name: 'SCADA Overview', branch: 'auto', x: 2, y: 1, cost: 720000, req: ['logbook'],
    desc: 'Offline earnings cap +2 h.', apply: (m) => { m.offlineCapH += 2; } },
  { id: 'pid', name: 'Interlock Logic', branch: 'auto', x: 1, y: 2, cost: 3e6, req: ['plc'],
    desc: 'AUTO-UPGRADE: interlocked upgrades of collider parts, holding heat under 95%. Toggle it on the Collider tab.', apply: (m) => { m.autoUpgrade = true; } },
  { id: 'lockin', name: 'Resonance Lock-in', branch: 'auto', x: 2, y: 2, cost: 1.8e6, req: ['scada', 'hoylepred'],
    desc: 'Hoyle windows you miss resolve as Good automatically.', apply: (m) => { m.autoHoyle = true; } },
  { id: 'grant', name: 'Grant Committee', branch: 'auto', x: 0, y: 3, cost: 1.2e7, req: ['pid'],
    desc: 'AUTO-RESEARCH: buys the cheapest affordable research. Toggle it here in the Lab.', apply: (m) => { m.autoResearch = true; } },
  { id: 'nightshift', name: 'Night Shift Crew', branch: 'auto', x: 2, y: 3, cost: 7.2e6, req: ['lockin'],
    desc: 'Offline earnings cap +3 h.', apply: (m) => { m.offlineCapH += 3; } },
  { id: 'twin2', name: 'Digital Twin', branch: 'auto', x: 1, y: 4, cost: 9.6e7, req: ['grant', 'nightshift'],
    desc: 'All reactions +10%, collider parts cost 10% less.', apply: (m) => { m.allRate *= 1.1; m.compDiscount *= 0.9; } },

  // ------------------------------------------------------------ neutron physics (Phase 3)
  { id: 'ntof', name: 'Time-of-Flight', branch: 'neutron', x: 1, y: 0, cost: 4e5, req: [], gate: 'sprocess',
    desc: 'Capture cross-sections ×1.5. CERN\'s n_TOF times neutrons down a 185 m flight path to measure how readily nuclei catch them.', apply: (m) => { m.capture *= 1.5; } },
  { id: 'foils', name: 'Activation Foils', branch: 'neutron', x: 0, y: 1, cost: 1.5e6, req: ['ntof'], gate: 'sprocess',
    desc: '¹³C Pocket ×2. Thin gold foils that turn radioactive count the neutrons that hit them.', apply: (m) => { m.channel.n13c *= 2; } },
  { id: 'borated', name: 'Borated Shielding', branch: 'neutron', x: 2, y: 1, cost: 4e6, req: ['ntof'], gate: 'sprocess',
    desc: 'Neutrons lost to poisons −30%. Boron swallows stray neutrons before they go anywhere useful.', apply: (m) => { m.poison *= 0.7; } },
  { id: 'c6d6', name: 'C₆D₆ Detectors', branch: 'neutron', x: 0, y: 2, cost: 1.2e7, req: ['foils'], gate: 'sprocess',
    desc: 'Capture cross-sections ×1.5. Deuterated benzene sees the capture gamma rays and almost ignores the neutrons.', apply: (m) => { m.capture *= 1.5; } },
  { id: 'mixing', name: 'Proton Mixing', branch: 'neutron', x: 1, y: 2, cost: 2.5e7, req: ['foils', 'borated'], gate: 'sprocess',
    desc: '¹³C Pocket ×2. How many protons leak into the carbon shell sets the size of the ¹³C pocket.', apply: (m) => { m.channel.n13c *= 2; } },
  { id: 'pulses', name: 'Thermal Pulses', branch: 'neutron', x: 2, y: 2, cost: 6e7, req: ['borated'], gate: 'sprocess',
    desc: '²²Ne Burner ×2, neutron density +0.5 orders of magnitude. Helium flashes every few thousand years fire the neon-22 source.', apply: (m) => { m.channel.n22ne *= 2; m.density += 0.5; } },
  { id: 'thermo', name: 'Thermocouples', branch: 'neutron', x: 0, y: 3, cost: 1.5e8, req: ['c6d6'], gate: 'sprocess',
    desc: 'Decay heat ×3, Hot Cell +50%. An RTG turns heat into power with thermocouples: no moving parts at all.', apply: (m) => { m.decay *= 3; m.hotCell *= 1.5; } },
  { id: 'dredge', name: 'Third Dredge-Up', branch: 'neutron', x: 2, y: 3, cost: 4e8, req: ['mixing', 'pulses'], gate: 'sprocess',
    desc: 'The next star inherits 15% more of the seed pool. Convection carries s-process matter to the surface, where winds spread it into space.', apply: (m) => { m.seedKeep += 0.15; } },
  // ------------------------------------------------------------ radiochemistry (Phase 4)
  { id: 'exchange', name: 'Ion Exchange', branch: 'radiochem', x: 1, y: 0, cost: 2e9, req: [], gate: 'radiochem',
    desc: 'Decay chains grow in ×1.5 faster. Resin columns pull each element out of the mix by charge: how radium and actinium were first separated cleanly.', apply: (m) => { m.ingrowth *= 1.5; } },
  { id: 'alphaspec', name: 'Alpha Spectroscopy', branch: 'radiochem', x: 0, y: 1, cost: 8e9, req: ['exchange'], gate: 'radiochem',
    desc: 'Chain bars count ×2 more atoms. Every α emitter has its own line energy, so a silicon detector can tell the daughters apart.', apply: (m) => { m.assay *= 2; } },
  { id: 'purex', name: 'PUREX', branch: 'radiochem', x: 2, y: 1, cost: 2e10, req: ['exchange'], gate: 'radiochem',
    desc: 'Oklo Pile ×2. Solvent extraction splits uranium and plutonium from fission products: the process behind every reprocessing plant.', apply: (m) => { m.channel.oklo *= 2; } },
  { id: 'emanation', name: 'Emanation Chamber', branch: 'radiochem', x: 0, y: 2, cost: 6e10, req: ['alphaspec'], gate: 'radiochem',
    desc: 'Decay chains grow in ×2 faster. Radon is a gas: Rutherford called it "emanation" and simply pumped it off the thorium.', apply: (m) => { m.ingrowth *= 2; } },
  { id: 'szilard', name: 'Szilard–Chalmers', branch: 'radiochem', x: 1, y: 2, cost: 1e11, req: ['alphaspec', 'purex'], gate: 'radiochem',
    desc: 'Fission Stardust ×1.5. A nucleus that catches a neutron recoils out of its molecule, so the new isotope washes out chemically (Szilard and Chalmers, 1934).', apply: (m) => { m.fission *= 1.5; } },
  { id: 'geoneutrino', name: 'Geoneutrino Detector', branch: 'radiochem', x: 2, y: 2, cost: 2e11, req: ['purex'], gate: 'radiochem',
    desc: 'Chain heat ×2. KamLAND caught antineutrinos from uranium and thorium inside the Earth in 2005: about half of Earth\'s heat is their decay.', apply: (m) => { m.chainHeat *= 2; } },
  { id: 'isolde', name: 'Isotope Separator', branch: 'radiochem', x: 1, y: 3, cost: 8e11, req: ['emanation', 'geoneutrino'], gate: 'radiochem',
    desc: 'Chain bars count ×3 more atoms. An online mass separator picks single isotopes out by mass, the way CERN\'s ISOLDE has since 1967.', apply: (m) => { m.assay *= 3; } },
];

export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));
