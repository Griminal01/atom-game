import { CHANNELS, type ChannelId } from '../data/channels';
import type { CompType } from '../data/components';
import { RING_SLOTS } from '../data/components';
import { ISO_LIST, type Iso } from '../data/isotopes';
import { STATIONS } from '../data/nuclides';
import type { DailyRecord, LabRun } from './experiments';
import { freshActinides, type Actinides } from '../data/actinides';
import type { Remnant, RemnantKind } from '../data/remnants';

export interface Slot {
  t: CompType;
  l: number;
  /** sim time until which the component is quenched (0 = fine) */
  q: number;
}

/** One slot of a saved layout: the part and the level it had reached. */
export interface BlueprintSlot { t: CompType; l: number }

export interface Buff {
  k: 'energy' | 'rate' | 'data';
  mult: number;
  until: number;
  label: string;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  quality: 'low' | 'med' | 'high';
  buyMode: 1 | 10 | 0; // 0 = max
  advisorAim: 'energy' | 'element'; // Stanisław Ulam Lv 4: what his buying aims at
  autoRebuild: boolean; // John Adams Lv 2: rebuild the blueprint after each collapse
  /** automation switches; only matter once the matching research is owned */
  autoBuy: boolean;
  autoUpgrade: boolean;
  autoResearch: boolean;
  /** Reactor era sections the player folded away */
  fold: string[];
  /** number style: named prefixes, scientific or engineering */
  notation: 'std' | 'sci' | 'eng';
  /** calmer effects: no shake, softer flashes, no pulsing. 'auto' follows the phone's setting */
  reduceMotion: 'auto' | 'on' | 'off';
  /** reaction cards: one line each (tap to expand), or every detail always */
  cards: 'compact' | 'detailed';
}

export interface GameState {
  v: number;
  /** sim seconds in this run */
  time: number;
  totalTime: number;
  energy: number;
  runEnergy: number;
  lifetimeEnergy: number;
  stocks: Record<Iso, number>;
  /** lifetime atoms made per element symbol, plus 'D' and 'He3' isotope keys */
  made: Record<string, number>;
  channels: Record<ChannelId, number>;
  slots: (Slot | null)[];
  /** John Adams's blueprint: the ring as it stood at the last collapse (or when saved by hand) */
  blueprint: (BlueprintSlot | null)[] | null;
  /** a rebuild from the blueprint is under way */
  rebuild: boolean;
  data: number;
  research: string[];
  /** repeatable research levels this run */
  refine: Record<string, number>;
  /** papers published, lifetime (never resets) */
  papers: number;
  /** sim time of the next automation pass */
  autoAt: number;
  scientists: Record<string, number>;
  quarks: number;
  discovered: string[];
  stardust: number;
  totalStardust: number;
  collapses: number;
  /** class of the star burning now (data/stars): it sets the scene's colours */
  star: string;
  /** beam steering (core/steering): orbit drift 0 (centred) .. 1, and the loop's gains (kept forever) */
  orbit: number;
  pid: { kp: number; ki: number; kd: number };
  perks: Record<string, number>;
  buffs: Buff[];
  combo: number;
  bestCombo: number;
  hoyleAt: number;
  hoylePending: number; // sim time the pending window expires, 0 = none
  exoticAt: number;
  rng: number;
  lastSeen: number;
  settings: Settings;
  stats: { taps: number; hoylePerfect: number; exotics: number; quenches: number; reactions: number; captures: number };
  seenIntro: boolean;
  /** "How it works" guides already shown (they open from the library after) */
  explained: string[];
  /** rings built (lifetime): 1 = Booster, 2 = + Synchrotron */
  rings: number;
  /** guided-start step reached (see core/tutorial.ts); TUT_DONE once finished */
  tut: number;
  /** experiments beaten: id → best time (sim seconds) */
  expDone: Record<string, number>;
  daily: DailyRecord;
  /** set while this state is an Experiment sandbox; holds the main run */
  lab: LabRun | null;
  /** achievement ids earned (lifetime) */
  achievements: string[];
  /** collapse count when iron was first discovered (-1 = not yet): Phase 3 Star Ladder rungs count from here */
  ironAt: number;
  /** seed iron-56 inherited from earlier stars' cores (metallicity), atoms */
  metal: number;
  /** the s-process zone this run (core/sprocess) */
  spro: SProcess;
  /** Hot Cell: sealed radioactive isotopes by branch station symbol, atoms (survives collapses) */
  hot: Record<string, number>;
  /** lifetime atoms taken down each branch point's capture route, by station symbol */
  bmade: Record<string, number>;
  // ---------------------------------------------------------------- Phase 4: supernovae
  supernovae: number;
  /** Remnant Mass to spend, and earned lifetime */
  remnantMass: number;
  totalRemnantMass: number;
  /** the Remnant Field: one per supernova, forever */
  remnants: Remnant[];
  /** Remnant tree levels (never reset) */
  rperks: Record<string, number>;
  /** Stardust earned since the last supernova: what the next one's Remnant Mass is made from */
  dustSinceNova: number;
  /** long-lived actinide parents from Neutron Floods, atoms (never reset) */
  act: Actinides;
  /** chain daughters present now, atoms by element */
  chain: Record<string, number>;
  /** r-only isotopes charted by a flood */
  rcharted: string[];
  /** a Neutron Flood waiting for its freeze-out (right after a supernova) */
  flood: Flood | null;
  /** Oklo Pile: share of the peak U-235 stock it leaves alone, and that peak */
  oklo: { reserve: number; top: number };
  /** Control Rods loop gains (kept forever) */
  rodPid: { kp: number; ki: number; kd: number };
}

export interface Flood {
  k: RemnantKind;
  /** the flood has started (it waits for the player to watch it) */
  on: boolean;
  /** seconds since the bounce */
  t: number;
  /** actinide-scale matter the flood carries */
  atoms: number;
  /** Stardust the supernova's own run earned: fission pays a share of it back */
  dust: number;
}

export interface SProcess {
  /** nuclei climbing each station (data/nuclides STATIONS order) */
  x: number[];
  /** nuclei parked at each station's branch isotope, waiting to decay */
  w: number[];
  /** station index the exposure is aimed at by hand (-1 = follow the next discovery) */
  aim: number;
  /** player's choice to let the Exposure Controller aim */
  auto: boolean;
}

/** A new s-process zone aims at copper, the first element past the iron group. */
export const FIRST_AIM = 3;

export function freshSpro(): SProcess {
  return { x: new Array(STATIONS.length).fill(0), w: new Array(STATIONS.length).fill(0), aim: FIRST_AIM, auto: true };
}

export const SAVE_VERSION = 1;

export function freshStocks(): Record<Iso, number> {
  const s = Object.fromEntries(ISO_LIST.map((k) => [k, 0])) as Record<Iso, number>;
  s.p = 50;
  return s;
}

export function freshChannels(): Record<ChannelId, number> {
  const c = Object.fromEntries(CHANNELS.map((d) => [d.id, 0])) as Record<ChannelId, number>;
  c.pp = 1;
  return c;
}

export function freshSlots(): (Slot | null)[] {
  const s: (Slot | null)[] = new Array(RING_SLOTS).fill(null);
  s[3] = { t: 'dipole', l: 2, q: 0 };
  s[9] = { t: 'rf', l: 2, q: 0 };
  return s;
}

export function newGame(now = Date.now()): GameState {
  return {
    v: SAVE_VERSION,
    time: 0,
    totalTime: 0,
    energy: 0,
    runEnergy: 0,
    lifetimeEnergy: 0,
    stocks: freshStocks(),
    made: { H: 50 },
    channels: freshChannels(),
    slots: freshSlots(),
    blueprint: null,
    rebuild: false,
    data: 0,
    research: [],
    refine: {},
    papers: 0,
    autoAt: 0,
    scientists: {},
    quarks: 0,
    discovered: ['H'],
    stardust: 0,
    totalStardust: 0,
    collapses: 0,
    star: 'G',
    orbit: 0,
    pid: { kp: 1, ki: 0, kd: 0 },
    perks: {},
    buffs: [],
    combo: 0,
    bestCombo: 0,
    hoyleAt: 0,
    hoylePending: 0,
    exoticAt: 150,
    rng: (now % 2147483646) + 1,
    lastSeen: now,
    settings: { sound: true, music: true, haptics: true, quality: 'high', buyMode: 1, autoBuy: true, autoUpgrade: true, autoRebuild: true, advisorAim: 'energy', autoResearch: true, fold: [], notation: 'std', reduceMotion: 'auto', cards: 'compact' },
    stats: { taps: 0, hoylePerfect: 0, exotics: 0, quenches: 0, reactions: 0, captures: 0 },
    seenIntro: false,
    explained: [],
    tut: 0,
    expDone: {},
    daily: { best: 0, day: -1, dayBest: 0, history: [] },
    lab: null,
    rings: 1,
    achievements: [],
    ironAt: -1,
    metal: 0,
    spro: freshSpro(),
    hot: {},
    bmade: {},
    supernovae: 0,
    remnantMass: 0,
    totalRemnantMass: 0,
    remnants: [],
    rperks: {},
    dustSinceNova: 0,
    act: freshActinides(),
    chain: {},
    rcharted: [],
    flood: null,
    oklo: { reserve: 0.5, top: 0 },
    rodPid: { kp: 1, ki: 0, kd: 0 },
  };
}

/** Park–Miller PRNG stored in state so sims are reproducible. */
export function rand(s: GameState): number {
  s.rng = (s.rng * 48271) % 2147483647;
  return (s.rng - 1) / 2147483646;
}
