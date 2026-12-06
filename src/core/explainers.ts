/**
 * "How it works" guides: short animated explainers for the game's harder ideas.
 * Each one shows itself the first time its mechanic turns up (`when`), is kept in the
 * guide library afterwards, and can be replayed from the "?" beside that mechanic.
 * The animations live in ui/explain.tsx; this file holds the words and the triggers.
 */
import { featureOpen } from '../data/ladder';
import { canCollapse, channelUnlocked, computeMods, coreMass } from './rules';
import type { GameState } from './state';
import { TUT_DONE, TUT_STEPS } from './tutorial';

export interface Explainer {
  id: string;
  title: string;
  /** one line for the guide library */
  blurb: string;
  /** what the player is looking at when it first shows */
  when: (s: GameState) => boolean;
  /** one caption per animated beat */
  beats: string[];
}

const RING_STEP = TUT_STEPS.findIndex((t) => t.id === 'ring');
const mainOf = (s: GameState) => s.lab ? s.lab.main : s;

export const EXPLAINERS: Explainer[] = [
  {
    id: 'barrier', title: 'The Coulomb barrier', blurb: 'Why heavier elements need a stronger beam',
    when: (s) => s.tut >= RING_STEP,
    beats: [
      'Every nucleus is positively charged, so two nuclei push each other away. That push is the Coulomb barrier, and a slow nucleus just rolls back.',
      'With enough beam energy a nucleus makes it over the top. Up close, the strong force snaps the two together: they fuse and release energy.',
      'More protons make a taller barrier. Each new element needs more beam energy, so upgrade Dipoles and RF cavities to keep climbing.',
    ],
  },
  {
    id: 'rhythm', title: 'Resonance combo', blurb: 'Tapping in time with the beam',
    when: (s) => s.tut >= TUT_DONE,
    beats: [
      'The chamber pulses each time the bunches cross. Tap on the pulse and your Resonance combo climbs: every step adds 10% to each tap, and 2% to the whole beam while it lasts.',
      'Tap off the beat and the combo halves. Stop tapping for a couple of seconds and it resets. The Ion Source keeps running either way.',
    ],
  },
  {
    id: 'ring', title: 'Building the ring', blurb: 'Neighbours, heat, cryo and quenches',
    when: (s) => s.tut >= TUT_DONE && (s.slots.filter(Boolean).length >= 4 || s.stats.quenches > 0 || s.collapses > 0),
    beats: [
      'Parts help their neighbours. A Quadrupole beside a Dipole focuses the beam, and RF cavities in a row boost each other. Where you put things matters.',
      'Every magnet and cavity makes heat. A Cryo plant cools the slots next to it, so build it in the middle of your hottest parts.',
      'Too hot and a superconducting magnet quenches: it suddenly loses superconductivity and stops working. Tap the red slot to vent it and bring it back.',
    ],
  },
  {
    id: 'hoyle', title: 'The Hoyle resonance', blurb: 'How three heliums make carbon',
    when: (s) => s.channels.alpha3 > 0,
    beats: [
      'Two helium nuclei can fuse into beryllium-8, but it falls apart again in about 10⁻¹⁶ seconds.',
      'If a third helium arrives in that instant, carbon-12 forms. It only works because carbon has an energy level at 7.65 MeV that matches perfectly: the Hoyle resonance.',
      'Every so often the Hoyle ring appears over the chamber. Tap just as the closing ring meets the target for a burst of carbon. Perfect timing pays most.',
    ],
  },
  {
    id: 'cno', title: 'The CNO cycle', blurb: 'Carbon as a catalyst for hydrogen burning',
    when: (s) => s.channels.cno > 0 || channelUnlocked(s, 'cno', computeMods(s)),
    beats: [
      'In heavier stars, carbon helps hydrogen burn. A carbon nucleus catches a proton, then another, decaying to nitrogen and oxygen along the way.',
      'After the fourth proton, a helium nucleus breaks off and carbon-12 is back where it started. The carbon is never used up: more carbon means faster burning.',
    ],
  },
  {
    id: 'collapse', title: 'Stellar Collapse', blurb: 'Trading a run for Stardust',
    when: (s) => !s.lab && s.collapses === 0 && canCollapse(s),
    beats: [
      'A star can only burn for so long. Collapse it: the core falls in on itself and the outer layers are blasted out into space.',
      'Those layers become Stardust. Spend it on the constellation in the Cosmos tab: every star you light is a permanent perk.',
      'You lose this run’s energy, reactions and collider, but every element you’ve discovered stays, and each one boosts all your energy from then on.',
    ],
  },
  {
    id: 'spallation', title: 'Cosmic-ray spallation', blurb: 'Where lithium, beryllium and boron come from',
    when: (s) => computeMods(s).spallation,
    beats: [
      'Stars skip lithium, beryllium and boron. They are so fragile that a star’s core destroys them faster than it makes them.',
      'Out in space, fast cosmic-ray protons smash into carbon and oxygen and chip off small fragments. That is where most Li, Be and B in the universe comes from. Your Spallation Target does the same.',
    ],
  },
  {
    id: 'steering', title: 'Beam steering', blurb: 'Keeping the orbit centred, by hand or by PID',
    when: (s) => featureOpen(s, 'steering'),
    beats: [
      'The beam’s orbit slowly drifts off centre. The further it drifts, the fewer bunches collide and the lower your luminosity.',
      'Drag the beam back to the middle and you get a focus bonus while it stays there.',
      'Or tune a PID loop to hold it for you. P pushes back in proportion to the error, I removes a steady drift, and D damps the overshoot. Too much gain and it rings.',
    ],
  },
  {
    id: 'ironwall', title: 'The Iron Wall', blurb: 'Why fusion stops at iron',
    when: (s) => s.discovered.includes('Ni') || coreMass(s) > 0,
    beats: [
      'Each fusion step up to iron makes nuclei more tightly bound, and that difference comes out as energy. Iron sits at the very top of the curve.',
      'Past iron, fusing costs energy instead of releasing it. Iron piles up in the core as ash, and as the core gets heavier, gamma rays shatter iron back into helium, eating your income.',
      'At 1.44 solar masses (the Chandrasekhar limit) the core can no longer hold itself up. Collapse close to the limit for bonus Stardust.',
    ],
  },
  {
    id: 'sprocess', title: 'Neutron capture', blurb: 'Climbing the Chart of Nuclides',
    when: (s) => featureOpen(s, 'sprocess'),
    beats: [
      'The Chart of Nuclides: protons go up, neutrons go across. The stable nuclei form a narrow valley. Neutrons have no charge, so there is no barrier to stop them.',
      'Helium burning in the star frees neutrons (from the ¹³C pocket and the ²²Ne burner). Each one a nucleus catches makes it one step heavier: one square to the right.',
      'Too many neutrons and it beta-decays: a neutron turns into a proton and an electron flies off. That is one square up and to the left: a new element. Capture, decay, repeat, all the way to bismuth.',
    ],
  },
  {
    id: 'hotcell', title: 'Branch points and the Hot Cell', blurb: 'Turning radioactive isotopes into heat',
    when: (s) => featureOpen(s, 'hotcell'),
    beats: [
      'At a branch point the next isotope is radioactive but slow to decay. Some nuclei catch another neutron first and some decay first, so the path splits and some isotopes get stuck waiting.',
      'Seal those waiting isotopes in the Hot Cell. As they decay they give off heat, and that heat boosts every run, even through collapses.',
      'Every half-life, half of what is left decays, so the heat slowly fades. Short-lived isotopes burn hot and fast; long-lived ones are a gentle, steady glow. Seal more to top it up.',
    ],
  },
];

export const EXPLAINER_BY_ID: Record<string, Explainer> = Object.fromEntries(EXPLAINERS.map((e) => [e.id, e]));

/** Guides whose mechanic has turned up but that the player hasn't been shown yet. */
export function pendingExplainers(s: GameState): Explainer[] {
  const seen = new Set(mainOf(s).explained);
  return EXPLAINERS.filter((e) => !seen.has(e.id) && e.when(s));
}

/** Guides the player can open from the library. */
export function knownExplainers(s: GameState): Explainer[] {
  const seen = new Set(mainOf(s).explained);
  return EXPLAINERS.filter((e) => seen.has(e.id));
}

export function markExplained(s: GameState, ids: string[]): void {
  const m = mainOf(s);
  for (const id of ids) if (!m.explained.includes(id)) m.explained.push(id);
}
