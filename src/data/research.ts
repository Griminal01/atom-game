import type { Mods } from '../core/mods';

export interface ResearchDef {
  id: string;
  name: string;
  branch: 'magnets' | 'accel' | 'detect' | 'cryo' | 'theory' | 'auto';
  desc: string;
  cost: number; // Data
  req: string[];
  /** grid position for the tree view */
  x: number;
  y: number;
  apply: (m: Mods) => void;
}

export const BRANCH_COLOR: Record<ResearchDef['branch'], string> = {
  magnets: '#4d8bff', accel: '#ffa94d', detect: '#c77dff', cryo: '#66e3ff', theory: '#ffd43b', auto: '#51e8a0',
};

export const RESEARCH: ResearchDef[] = [
  { id: 'cloud', name: 'Cloud Chamber', branch: 'detect', x: 0, y: 0, cost: 100, req: [],
    desc: 'Detectors produce +60% Data. (Wilson, 1911)', apply: (m) => { m.detector *= 1.6; } },
  { id: 'copper', name: 'Water-Cooled Copper', branch: 'magnets', x: 1, y: 0, cost: 160, req: [],
    desc: 'Dipoles bend +30% harder.', apply: (m) => { m.dipole *= 1.3; } },
  { id: 'klystron', name: 'Klystron Amplifiers', branch: 'accel', x: 2, y: 0, cost: 160, req: [],
    desc: 'RF cavities accelerate +30%.', apply: (m) => { m.rf *= 1.3; } },
  { id: 'strongfocus', name: 'Strong Focusing', branch: 'magnets', x: 1, y: 1, cost: 600, req: ['copper'],
    desc: 'Quadrupoles +60% luminosity. (Courant, Livingston & Snyder, 1952)', apply: (m) => { m.quad *= 1.6; } },
  { id: 'bunch', name: 'Bunch Compression', branch: 'accel', x: 2, y: 1, cost: 600, req: ['klystron'],
    desc: 'Tapping fires denser bunches: tap rewards ×2.', apply: (m) => { m.tap *= 2; } },
  { id: 'bubble', name: 'Bubble Chamber', branch: 'detect', x: 0, y: 1, cost: 800, req: ['cloud'],
    desc: 'Data ×2. (Glaser, 1952)', apply: (m) => { m.data *= 2; } },
  { id: 'ln2', name: 'Liquid Nitrogen', branch: 'cryo', x: 3, y: 1, cost: 900, req: [],
    desc: 'Cryo plants remove +50% heat. 77 K.', apply: (m) => { m.cryo *= 1.5; } },
  { id: 'gamow', name: 'Gamow Peak Theory', branch: 'theory', x: 1, y: 2, cost: 2400, req: ['strongfocus'],
    desc: 'Quantum tunnelling: all Coulomb barriers −15%.', apply: (m) => { m.barrier *= 0.85; } },
  { id: 'diag', name: 'Beam Diagnostics', branch: 'detect', x: 0, y: 2, cost: 3000, req: ['bubble'],
    desc: 'Resonance timing window +40 ms.', apply: (m) => { m.comboWindowMs += 40; } },
  { id: 'hoylepred', name: 'Hoyle\'s Prediction', branch: 'theory', x: 2, y: 2, cost: 4000, req: ['bunch'],
    desc: 'Triple-alpha ×2 and a wider Hoyle window.', apply: (m) => { m.channel.alpha3 *= 2; m.hoyleWindow *= 1.25; } },
  { id: 'nbti', name: 'NbTi Superconductor', branch: 'magnets', x: 1, y: 3, cost: 12000, req: ['gamow', 'ln2'],
    desc: 'Dipoles ×2 and RF ×1.5. Superconducting: −20% heat.', apply: (m) => { m.dipole *= 2; m.rf *= 1.5; m.heat *= 0.8; } },
  { id: 'lhe', name: 'Liquid Helium', branch: 'cryo', x: 3, y: 2, cost: 10000, req: ['ln2'],
    desc: 'Cryo ×2. 4.2 K: quench chance halved.', apply: (m) => { m.cryo *= 2; m.quenchChance *= 0.5; } },
  { id: 'autovent', name: 'Quench Protection', branch: 'auto', x: 3, y: 3, cost: 18000, req: ['lhe'],
    desc: 'Quenched magnets vent themselves automatically.', apply: (m) => { m.autoVent = true; } },
  { id: 'betheweiz', name: 'Bethe–Weizsäcker', branch: 'theory', x: 2, y: 3, cost: 30000, req: ['hoylepred'],
    desc: 'CNO cycle ×2. (Bethe, 1939)', apply: (m) => { m.channel.cno *= 2; } },
  { id: 'wire', name: 'Wire Chambers', branch: 'detect', x: 0, y: 3, cost: 50000, req: ['diag'],
    desc: 'Data ×3 and exotic particles appear 50% more often. (Charpak, 1968)', apply: (m) => { m.data *= 3; m.exoticFreq *= 1.5; } },
  { id: 'nb3sn', name: 'Nb₃Sn Magnets', branch: 'magnets', x: 1, y: 4, cost: 160000, req: ['nbti', 'wire'],
    desc: 'Dipoles ×2, RF ×2. 11 T fields.', apply: (m) => { m.dipole *= 2; m.rf *= 2; } },
];

export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));
