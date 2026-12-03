import type { Mods } from '../core/mods';

/**
 * Repeatable research: no level cap, costs grow geometrically. These are the
 * run's long-term Data sink once the tree is done. They reset on Stellar Collapse.
 */
export interface RefinementDef {
  id: string;
  name: string;
  /** what one level does, shown on the card */
  per: string;
  color: string;
  base: number; // Data cost of level 1
  growth: number;
  effect: (lvl: number) => string;
  apply: (m: Mods, lvl: number) => void;
}

const pct = (x: number) => `×${x.toFixed(2)}`;

export const REFINEMENTS: RefinementDef[] = [
  { id: 'calib', name: 'Magnet Calibration', per: 'Dipoles & RF +3%', color: '#4d8bff', base: 25000, growth: 1.7,
    effect: (l) => `Dipoles & RF ${pct(Math.pow(1.03, l))}`,
    apply: (m, l) => { m.dipole *= Math.pow(1.03, l); m.rf *= Math.pow(1.03, l); } },
  { id: 'optics', name: 'Optics Tuning', per: 'Luminosity +3%', color: '#69db7c', base: 25000, growth: 1.7,
    effect: (l) => `Quadrupoles ${pct(Math.pow(1.03, l))}`,
    apply: (m, l) => { m.quad *= Math.pow(1.03, l); } },
  { id: 'cryoeff', name: 'Cryoplant Efficiency', per: 'Cooling +5%', color: '#66e3ff', base: 15000, growth: 1.6,
    effect: (l) => `Cryo ${pct(Math.pow(1.05, l))}`,
    apply: (m, l) => { m.cryo *= Math.pow(1.05, l); } },
  { id: 'reco', name: 'Reconstruction Software', per: 'Data +4%', color: '#c77dff', base: 30000, growth: 1.75,
    effect: (l) => `Data ${pct(Math.pow(1.04, l))}`,
    apply: (m, l) => { m.data *= Math.pow(1.04, l); } },
  { id: 'rates', name: 'Rate Measurements', per: 'All reactions +2%', color: '#ffd43b', base: 50000, growth: 1.8,
    effect: (l) => `All reactions ${pct(Math.pow(1.02, l))}`,
    apply: (m, l) => { m.allRate *= Math.pow(1.02, l); } },
];

export const REFINEMENT_BY_ID = Object.fromEntries(REFINEMENTS.map((r) => [r.id, r]));

/** Refinements open once this many tree nodes are researched in the current run. */
export const REFINE_UNLOCK = 20;

// ---------------------------------------------------------------- papers

/**
 * Publishing turns Data into Quarks plus a permanent energy bonus (citations).
 * The paper count never resets, so this is the cross-run Data sink.
 */
export const PAPER_BASE = 50000;
export const PAPER_GROWTH = 2.2;
export const PAPER_ENERGY = 1.03;

export function paperCost(papers: number): number {
  return PAPER_BASE * Math.pow(PAPER_GROWTH, papers);
}

/** Real landmark papers, cycled for flavour. */
export const PAPER_TITLES = [
  'On the Constitution of Atoms and Molecules',
  'Energy Production in Stars',
  'The Origin of Chemical Elements (αβγ)',
  'Synthesis of the Elements in Stars (B²FH)',
  'A Nuclear Reaction Rate Compilation',
  'Observation of a New Particle',
  'Possible Existence of a Neutron',
  'The Quantum Theory of the Nucleus',
  'Thermonuclear Reaction Rates',
  'Evidence for the 7.65 MeV State of Carbon-12',
];
