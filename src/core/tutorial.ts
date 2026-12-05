/**
 * Guided start. A new game begins fully manual: no Ion Source, so nothing
 * runs until the player fires bunches by hand. Each step introduces one idea
 * and opens the part of the UI it needs. The step reached is stored in
 * `s.tut` and only ever moves forward.
 */
import { canCollapse, channelCost, computeMods } from './rules';
import type { GameState } from './state';
import { sproOpen } from './sprocess';

export type TutTab = 'reactor' | 'collider' | 'lab' | 'chart' | 'table' | 'cosmos';

export interface TutStep {
  id: string;
  title: string;
  text: string;
  /** tab the step points at, if any */
  tab?: TutTab;
  done: (s: GameState) => boolean;
  /** 0..1 progress shown on the prompt */
  progress: (s: GameState) => number;
}

const ringWork = (s: GameState) =>
  s.slots.reduce((a, x) => a + (x ? x.l : 0), 0) - 4 + Math.max(0, s.slots.filter(Boolean).length - 2);

export const TUT_STEPS: TutStep[] = [
  {
    id: 'tap', title: 'Fire a proton bunch',
    text: 'Tap the glowing chamber. Protons collide and some fuse into deuterium, releasing energy.',
    done: (s) => s.stats.taps >= 4,
    progress: (s) => s.stats.taps / 4,
  },
  {
    id: 'pp', title: 'Level up pp Fusion', tab: 'reactor',
    text: 'Each level fuses more protons per bunch, so every tap is worth more.',
    done: (s) => s.channels.pp >= 3,
    progress: (s) => (s.channels.pp - 1) / 2,
  },
  {
    id: 'source', title: 'Build the Ion Source', tab: 'reactor',
    text: 'It injects bunches on its own. Your collider will run without you, even while you’re away.',
    done: (s) => s.channels.source >= 1,
    progress: (s) => s.energy / channelCost(s, 'source', computeMods(s)),
  },
  {
    id: 'pd', title: 'Build Deuteron Capture', tab: 'reactor',
    text: 'Deuterium is piling up. Fuse it with another proton to make helium-3.',
    done: (s) => s.channels.pd >= 1,
    progress: (s) => s.energy / channelCost(s, 'pd', computeMods(s)),
  },
  {
    id: 'ring', title: 'Upgrade the ring', tab: 'collider',
    text: 'Heavier nuclei repel harder. Upgrade a Dipole or RF cavity in the Collider to raise beam energy.',
    done: (s) => ringWork(s) > 0,
    progress: () => 0,
  },
  {
    id: 'detector', title: 'Place a Detector', tab: 'collider',
    text: 'Tap an empty slot and place a Detector. It records collisions as Data for research.',
    done: (s) => s.slots.some((x) => x?.t === 'detector'),
    progress: () => 0,
  },
  {
    id: 'lab', title: 'Research something', tab: 'lab',
    text: 'Spend Data in the Lab, starting with the Cloud Chamber. Upgrade your Detector to collect Data faster.',
    done: (s) => s.research.length > 0,
    progress: (s) => s.data / 100,
  },
];

export const TUT_DONE = TUT_STEPS.length;

export function tutStep(s: GameState): TutStep | null {
  return s.tut < TUT_DONE ? TUT_STEPS[s.tut] : null;
}

/** Move past every finished step. Returns true if the step changed. */
export function advanceTutorial(s: GameState): boolean {
  const from = s.tut;
  while (s.tut < TUT_DONE && TUT_STEPS[s.tut].done(s)) s.tut++;
  return s.tut !== from;
}

const at = (id: string) => TUT_STEPS.findIndex((t) => t.id === id);

/** Which bottom tabs exist yet. */
export function tabOpen(s: GameState, tab: TutTab): boolean {
  switch (tab) {
    case 'reactor': return s.tut >= at('pp');
    case 'collider': return s.tut >= at('ring');
    case 'lab': return s.tut >= at('lab') || s.data > 0 || s.research.length > 0;
    case 'chart': return sproOpen(s);
    case 'table': return s.tut >= TUT_DONE || s.discovered.length > 1;
    case 'cosmos': return s.collapses > 0 || s.discovered.includes('C') || canCollapse(s);
  }
}

/** Reactions the guided start shows (null = no filter). */
export function tutReactions(s: GameState): string[] | null {
  if (s.tut <= at('pp')) return ['pp'];
  if (s.tut === at('source')) return ['source', 'pp'];
  if (s.tut === at('pd')) return ['source', 'pp', 'pd'];
  return null;
}

/** HUD beam/lumi/heat pills only mean something once the ring is in play. */
export function pillsOpen(s: GameState): boolean {
  return s.tut >= at('ring');
}
