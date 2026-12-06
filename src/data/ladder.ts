import type { GameState } from '../core/state';
import { STARS } from './stars';

/**
 * The Star Ladder. The game is short, so every Stellar Collapse should bring something
 * new to play with, not just bigger numbers. Each rung opens one feature after a given
 * number of collapses.
 *
 * Anything a player has already used stays open (`used`), so older saves never lose
 * a feature they had.
 */
export type Feature = 'constellation' | 'scientists' | 'automation' | 'steering' | 'refine' | 'experiments' | 'starpick'
  // Phase 3: counted from the collapse that found iron
  | 'sprocess' | 'hotcell' | 'autoaim'
  // Phase 4: counted in supernovae
  | 'remnants' | 'chains' | 'rods' | 'radiochem' | 'freezeout';

export interface Rung {
  feature: Feature;
  /** collapses needed (counted from the first iron discovery when `afterIron`) */
  at: number;
  /** Phase 3 rungs: `at` counts collapses since iron was first discovered */
  afterIron?: boolean;
  /** Phase 4 rungs: `at` counts supernovae, not collapses */
  afterNova?: boolean;
  name: string;
  /** one line for the reveal and the teaser */
  blurb: string;
  /** where to find it */
  where: string;
  used?: (s: GameState) => boolean;
}

export const LADDER: Rung[] = [
  {
    feature: 'constellation', at: 1, name: 'The Constellation', where: 'Cosmos',
    blurb: 'Spend Stardust on permanent perks. Light Polaris for Cosmic Rays: elements no star can make.',
  },
  {
    feature: 'automation', at: 1, name: 'Automation', where: 'Lab › Research',
    blurb: 'A PLC Sequencer, upgrade interlocks and a Grant Committee join the research tree. Your lab starts to run itself.',
    used: (s) => s.research.includes('plc'),
  },
  {
    feature: 'scientists', at: 2, name: 'The Collaboration', where: 'Lab › Scientists',
    blurb: 'Six more physicists will join Bethe and Hoyle as you discover their elements. They stay through every collapse.',
    // a save from before the ladder that already has a later scientist keeps them (Bethe, Hoyle and Ulam join from the start)
    used: (s) => Object.entries(s.scientists).some(([id, l]) => l > 0 && !['bethe', 'hoyle', 'ulam'].includes(id)),
  },
  {
    feature: 'steering', at: 3, name: 'Beam Steering', where: 'Collider',
    blurb: 'Your orbit drifts off centre. Drag the beam back for a focus bonus, or tune a PID loop to hold it for you.',
  },
  {
    feature: 'refine', at: 4, name: 'Refinements & Papers', where: 'Lab › Refine',
    blurb: 'Endless Data upgrades, and papers that earn permanent citations and Quarks.',
    used: (s) => s.papers > 0 || Object.keys(s.refine).length > 0,
  },
  {
    feature: 'experiments', at: 5, name: 'Experiments', where: 'Cosmos › Experiments',
    blurb: 'Side runs under strange rules for permanent rewards, and a new Daily Experiment every day.',
    used: (s) => Object.keys(s.expDone).length > 0 || s.lab !== null,
  },
  {
    feature: 'starpick', at: STARS.length, name: 'Choose Your Star', where: 'Stellar Collapse',
    blurb: 'Every class of star has burned once. From now on you pick which one ignites next.',
  },
  // ---------------------------------------------------------------- Phase 3: past the Iron Wall
  {
    feature: 'sprocess', at: 1, afterIron: true, name: 'Neutron Capture', where: 'Chart',
    blurb: 'Fusion stops at iron, but neutrons have no charge to repel. Catch them on your iron core, one at a time, and climb the Chart of Nuclides all the way to bismuth. Your old core seeds the new star.',
    used: (s) => s.spro.x.some((v) => v > 0) || s.metal > 0,
  },
  {
    feature: 'hotcell', at: 2, afterIron: true, name: 'The Hot Cell', where: 'Chart',
    blurb: 'Seal radioactive isotopes from the branch points into an RTG. Their decay heat boosts every run, and keeps glowing through collapses.',
    used: (s) => Object.keys(s.hot).length > 0,
  },
  {
    feature: 'autoaim', at: 3, afterIron: true, name: 'Exposure Controller', where: 'Chart',
    blurb: 'A second control loop for the plant: it aims the neutron exposure at your next undiscovered element, so the s-process runs itself.',
  },
  // ---------------------------------------------------------------- Phase 4: counted in supernovae
  {
    feature: 'remnants', at: 1, afterNova: true, name: 'Remnants', where: 'Cosmos › Remnants',
    blurb: 'Every supernova leaves a neutron star or a black hole. Spend Remnant Mass on a perk tree that never resets.',
  },
  {
    feature: 'chains', at: 1, afterNova: true, name: 'Decay Chains', where: 'Chart › Chains',
    blurb: 'Thorium and uranium decay, step by step, through six elements no star makes. Watch them grow in toward equilibrium.',
  },
  {
    feature: 'rods', at: 2, afterNova: true, name: 'Control Rods', where: 'Reactor › Oklo Pile',
    blurb: 'Tune a PID loop on the rods to hold the Oklo Pile near critical: a well-held pile runs far harder.',
    used: (s) => s.rodPid.kp !== 1 || s.rodPid.ki !== 0 || s.rodPid.kd !== 0,
  },
  {
    feature: 'radiochem', at: 2, afterNova: true, name: 'Radiochemistry', where: 'Lab › Research',
    blurb: 'A research branch for the actinides: faster ingrowth, sharper assays, a stronger Oklo Pile.',
    used: (s) => s.research.some((r) => ['exchange', 'alphaspec', 'purex'].includes(r)),
  },
  {
    feature: 'freezeout', at: 3, afterNova: true, name: 'Freeze-out Controller', where: 'Supernova',
    blurb: 'A third control loop: it calls the freeze-out at the best moment of every Neutron Flood.',
  },
];

export const RUNG: Record<Feature, Rung> = Object.fromEntries(LADDER.map((r) => [r.feature, r])) as Record<Feature, Rung>;

/** The main run (an Experiment sandbox counts its parent's collapses). */
function mainOf(s: GameState): GameState {
  return s.lab ? s.lab.main : s;
}

/** The collapse number a rung opens on, for this player (Infinity until iron, for Phase 3 rungs). */
export function rungAt(s: GameState, r: Rung): number {
  if (r.afterNova) return Infinity; // on the supernova ladder, not the collapse ladder
  if (!r.afterIron) return r.at;
  const m = mainOf(s);
  return m.ironAt >= 0 ? m.ironAt + r.at : Infinity;
}

export function featureOpen(s: GameState, f: Feature): boolean {
  const r = RUNG[f];
  if (r.afterNova) return mainOf(s).supernovae >= r.at || !!r.used?.(s);
  return mainOf(s).collapses >= rungAt(s, r) || !!r.used?.(s);
}

/** Features that open at exactly this many collapses: what a collapse just brought. */
export function rungsAt(s: GameState, collapses: number): Rung[] {
  return LADDER.filter((r) => rungAt(s, r) === collapses);
}

/** The next feature still to come, for teasers (Phase 3 rungs appear once iron is found). */
export function nextRung(s: GameState): Rung | undefined {
  return LADDER.filter((r) => !featureOpen(s, r.feature) && Number.isFinite(rungAt(s, r))).sort((a, b) => rungAt(s, a) - rungAt(s, b))[0];
}

/** Phase 4 rungs that open at exactly this many supernovae. */
export function novaRungsAt(n: number): Rung[] {
  return LADDER.filter((r) => r.afterNova && r.at === n);
}

/** The next supernova rung still to come. */
export function nextNovaRung(s: GameState): Rung | undefined {
  return LADDER.filter((r) => r.afterNova && !featureOpen(s, r.feature)).sort((a, b) => a.at - b.at)[0];
}
