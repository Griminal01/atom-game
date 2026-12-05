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
export type Feature = 'constellation' | 'scientists' | 'automation' | 'steering' | 'refine' | 'experiments' | 'starpick';

export interface Rung {
  feature: Feature;
  /** collapses needed */
  at: number;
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
    used: (s) => Object.entries(s.scientists).some(([id, l]) => l > 0 && id !== 'bethe' && id !== 'hoyle'),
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
];

export const RUNG: Record<Feature, Rung> = Object.fromEntries(LADDER.map((r) => [r.feature, r])) as Record<Feature, Rung>;

/** Collapses on the main run (an Experiment sandbox counts its parent's). */
function collapsesOf(s: GameState): number {
  return s.lab ? s.lab.main.collapses : s.collapses;
}

export function featureOpen(s: GameState, f: Feature): boolean {
  const r = RUNG[f];
  return collapsesOf(s) >= r.at || !!r.used?.(s);
}

/** Features that open at exactly this many collapses: what a collapse just brought. */
export function rungsAt(collapses: number): Rung[] {
  return LADDER.filter((r) => r.at === collapses);
}

/** The next feature still to come, for teasers. */
export function nextRung(s: GameState): Rung | undefined {
  return LADDER.find((r) => !featureOpen(s, r.feature));
}
