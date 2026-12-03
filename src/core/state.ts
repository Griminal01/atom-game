import type { ChannelId } from '../data/channels';
import type { CompType } from '../data/components';
import { RING_SLOTS } from '../data/components';
import type { Iso } from '../data/isotopes';

export interface Slot {
  t: CompType;
  l: number;
  /** sim time until which the component is quenched (0 = fine) */
  q: number;
}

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
  /** automation switches; only matter once the matching research is owned */
  autoBuy: boolean;
  autoUpgrade: boolean;
  autoResearch: boolean;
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
  stats: { taps: number; hoylePerfect: number; exotics: number; quenches: number; reactions: number };
  seenIntro: boolean;
  /** guided-start step reached (see core/tutorial.ts); TUT_DONE once finished */
  tut: number;
}

export const SAVE_VERSION = 1;

export function freshStocks(): Record<Iso, number> {
  return { p: 50, d: 0, he3: 0, he4: 0, c12: 0, n14: 0, o16: 0, li7: 0, be9: 0, b11: 0 };
}

export function freshChannels(): Record<ChannelId, number> {
  return { source: 0, pp: 1, pd: 0, he3: 0, alpha3: 0, cno: 0, calpha: 0, spall: 0 };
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
    perks: {},
    buffs: [],
    combo: 0,
    bestCombo: 0,
    hoyleAt: 0,
    hoylePending: 0,
    exoticAt: 150,
    rng: (now % 2147483646) + 1,
    lastSeen: now,
    settings: { sound: true, music: true, haptics: true, quality: 'high', buyMode: 1, autoBuy: true, autoUpgrade: true, autoResearch: true },
    stats: { taps: 0, hoylePerfect: 0, exotics: 0, quenches: 0, reactions: 0 },
    seenIntro: false,
    tut: 0,
  };
}

/** Park–Miller PRNG stored in state so sims are reproducible. */
export function rand(s: GameState): number {
  s.rng = (s.rng * 48271) % 2147483647;
  return (s.rng - 1) / 2147483646;
}
