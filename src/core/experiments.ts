import { featureOpen } from '../data/ladder';
/**
 * Experiments: sandbox runs with handicaps. Starting one sets the main star
 * aside (it keeps burning in the background) and plays a fresh run under the
 * experiment's rules. Reach the goal for a permanent reward; leave any time.
 *
 * The Daily Experiment is the same machinery: a 20-minute fresh run with two
 * modifiers seeded from the UTC date, scored by energy made, with a personal best.
 */
import { CHANNELS } from '../data/channels';
import { ISOTOPES } from '../data/isotopes';
import type { Mods } from './mods';
import { coreMass } from './rules';
import { freshChannels, freshSlots, freshSpro, freshStocks, type GameState } from './state';

export interface ExperimentDef {
  id: string;
  name: string;
  /** one-line rules shown on the card */
  rules: string;
  /** element discovered (ever) before it can be attempted */
  req: string;
  goal: { k: 'energy'; v: number } | { k: 'core'; v: number };
  /** sim-second limit, if any */
  limit?: number;
  apply: (m: Mods) => void;
  reward: string;
  rewardApply: (m: Mods) => void;
}

const BURNING = CHANNELS.filter((c) => ['carbon', 'neon', 'oxygen', 'silicon'].includes(c.era));
const EVEN_BURN = BURNING.filter((c) => Object.keys(c.outputs).every((k) => ISOTOPES[k as keyof typeof ISOTOPES].z % 2 === 0)).map((c) => c.id);
const ODD_BURN = BURNING.map((c) => c.id).filter((id) => !EVEN_BURN.includes(id));

export const EXPERIMENTS: ExperimentDef[] = [
  {
    id: 'hand', name: 'Hand-Cranked', req: 'He',
    rules: 'Ion Source ×0.05. Your taps are ×3.',
    goal: { k: 'energy', v: 1e15 },
    apply: (m) => { m.channel.source *= 0.05; m.tap *= 3; },
    reward: 'Tap power ×2', rewardApply: (m) => { m.tap *= 2; },
  },
  {
    id: 'warm', name: 'Room Temperature', req: 'C',
    rules: 'Cryo plants work at a quarter strength. Heat ×1.5.',
    goal: { k: 'energy', v: 1e19 },
    apply: (m) => { m.cryo *= 0.25; m.heat *= 1.5; },
    reward: 'Heat −15%', rewardApply: (m) => { m.heat *= 0.85; },
  },
  {
    id: 'frozen', name: 'Grant Freeze', req: 'N',
    rules: 'No research can be bought.',
    goal: { k: 'energy', v: 1e19 },
    apply: (m) => { m.noResearch = true; },
    reward: 'Data ×1.5', rewardApply: (m) => { m.data *= 1.5; },
  },
  {
    id: 'cold', name: 'Cold Universe', req: 'O',
    rules: 'Coulomb barriers ×1.4.',
    goal: { k: 'energy', v: 1e21 },
    apply: (m) => { m.barrier *= 1.4; },
    reward: 'Coulomb barriers −7%', rewardApply: (m) => { m.barrier *= 0.93; },
  },
  {
    id: 'sprint', name: 'Sprint', req: 'O',
    rules: 'Make 1 ZeV inside 40 minutes.',
    goal: { k: 'energy', v: 1e21 }, limit: 40 * 60,
    apply: () => {},
    reward: 'Stardust ×1.25', rewardApply: (m) => { m.stardust *= 1.25; },
  },
  {
    id: 'odd', name: 'Odd One Out', req: 'Al',
    rules: 'Even-Z burning (the alpha ladder) ×0.05.',
    goal: { k: 'energy', v: 1e40 },
    apply: (m) => { for (const c of EVEN_BURN) m.channel[c] *= 0.05; },
    reward: 'Odd-Z branches ×2', rewardApply: (m) => { for (const c of ODD_BURN) m.channel[c] *= 2; },
  },
  {
    id: 'heavy', name: 'Heavy Core', req: 'Ni',
    rules: 'Photodisintegration ×2.5. Build a 1 M☉ iron core anyway.',
    goal: { k: 'core', v: 1 },
    apply: (m) => { m.photo *= 2.5; },
    reward: 'Photodisintegration −20%', rewardApply: (m) => { m.photo *= 0.8; },
  },
];

export const EXPERIMENT_BY_ID = Object.fromEntries(EXPERIMENTS.map((e) => [e.id, e]));

// ---------------------------------------------------------------- daily

export const DAILY_LIMIT = 20 * 60;
export const DAILY_QUARKS = 5;
export const DAILY_PB_QUARKS = 5;

export interface DailyMod { id: string; text: string; apply: (m: Mods) => void }

export const DAILY_GOOD: DailyMod[] = [
  { id: 'tap4', text: 'Taps ×4', apply: (m) => { m.tap *= 4; } },
  { id: 'data3', text: 'Data ×3', apply: (m) => { m.data *= 3; } },
  { id: 'cheap', text: 'Reactions cost half', apply: (m) => { m.costDiscount *= 0.5; } },
  { id: 'hoyle', text: 'Hoyle window and reward ×2', apply: (m) => { m.hoyleWindow *= 2; m.hoyleReward *= 2; } },
  { id: 'source', text: 'Ion Source ×3', apply: (m) => { m.channel.source *= 3; } },
  { id: 'tunnel', text: 'Coulomb barriers −20%', apply: (m) => { m.barrier *= 0.8; } },
];

export const DAILY_BAD: DailyMod[] = [
  { id: 'heat', text: 'Heat ×2', apply: (m) => { m.heat *= 2; } },
  { id: 'parts', text: 'Components cost ×3', apply: (m) => { m.compDiscount *= 3; } },
  { id: 'barrier', text: 'Coulomb barriers ×1.25', apply: (m) => { m.barrier *= 1.25; } },
  { id: 'slow', text: 'All reactions ×0.6', apply: (m) => { m.allRate *= 0.6; } },
  { id: 'dipole', text: 'Dipoles ×0.5', apply: (m) => { m.dipole *= 0.5; } },
  { id: 'dear', text: 'Reactions cost ×2', apply: (m) => { m.costDiscount *= 2; } },
];

/** Days since the epoch, UTC. */
export function dayNumber(now = Date.now()): number {
  return Math.floor(now / 86_400_000);
}

function hash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function dailyMods(day: number): [DailyMod, DailyMod] {
  const h = hash(day);
  return [DAILY_GOOD[h % DAILY_GOOD.length], DAILY_BAD[(h >>> 8) % DAILY_BAD.length]];
}

export interface DailyRecord {
  /** best score ever (energy made in one daily) */
  best: number;
  /** last day played and its best score */
  day: number;
  dayBest: number;
  /** recent days, newest first */
  history: { day: number; score: number }[];
}

export function freshDaily(): DailyRecord {
  return { best: 0, day: -1, dayBest: 0, history: [] };
}

// ---------------------------------------------------------------- sandbox runs

export interface LabRun {
  kind: 'exp' | 'daily';
  /** experiment id, or the day number for a daily */
  id: string;
  /** the main run, set aside; it keeps ticking in the background */
  main: GameState;
  /** quarks held when the sandbox started, so finds made inside carry back */
  quarks0: number;
}

export function labMods(s: GameState, m: Mods): void {
  for (const id of Object.keys(s.expDone)) EXPERIMENT_BY_ID[id]?.rewardApply(m);
  const L = s.lab;
  if (!L) return;
  if (L.kind === 'exp') EXPERIMENT_BY_ID[L.id]?.apply(m);
  else for (const d of dailyMods(Number(L.id))) d.apply(m);
}

export function experimentOpen(s: GameState, id: string): boolean {
  const e = EXPERIMENT_BY_ID[id];
  return !!e && s.discovered.includes(e.req);
}

export function labsOpen(s: GameState): boolean {
  return featureOpen(s, 'experiments');
}

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

/** A fresh run under the sandbox's rules. Lifetime progress is copied, run progress reset. */
function sandbox(main: GameState, kind: LabRun['kind'], id: string): GameState {
  const s = clone(main);
  s.energy = 0;
  s.runEnergy = 0;
  s.stocks = freshStocks();
  s.channels = freshChannels();
  s.channels.source = 1;
  s.slots = freshSlots();
  s.rebuild = false;
  s.research = [];
  s.refine = {};
  s.autoAt = 0;
  s.data = 0;
  s.buffs = [];
  s.combo = 0;
  s.orbit = 0;
  s.spro = { ...freshSpro(), aim: main.spro.aim, auto: main.spro.auto };
  s.time = 0;
  s.hoyleAt = 0;
  s.hoylePending = 0;
  s.exoticAt = 120;
  s.flood = null;
  s.lab = { kind, id, main, quarks0: main.quarks };
  return s;
}

export function startExperiment(main: GameState, id: string): GameState | null {
  if (main.lab || !labsOpen(main) || !experimentOpen(main, id)) return null;
  return sandbox(main, 'exp', id);
}

export function startDaily(main: GameState, now = Date.now()): GameState | null {
  if (main.lab || !labsOpen(main)) return null;
  return sandbox(main, 'daily', String(dayNumber(now)));
}

export function labLimit(s: GameState): number | null {
  const L = s.lab;
  if (!L) return null;
  if (L.kind === 'daily') return DAILY_LIMIT;
  return EXPERIMENT_BY_ID[L.id]?.limit ?? null;
}

/** 0..1 towards the experiment goal (energy on a log scale). */
export function labProgress(s: GameState): number {
  const L = s.lab;
  if (!L) return 0;
  if (L.kind === 'daily') return Math.min(1, s.time / DAILY_LIMIT);
  const g = EXPERIMENT_BY_ID[L.id].goal;
  if (g.k === 'core') return Math.min(1, coreMass(s) / g.v);
  if (s.runEnergy <= 1) return 0;
  return Math.min(1, Math.log10(s.runEnergy) / Math.log10(g.v));
}

export type LabStatus = 'running' | 'won' | 'failed' | 'done';

export function labStatus(s: GameState): LabStatus {
  const L = s.lab;
  if (!L) return 'running';
  const lim = labLimit(s);
  if (L.kind === 'daily') return lim !== null && s.time >= lim ? 'done' : 'running';
  const g = EXPERIMENT_BY_ID[L.id].goal;
  const won = g.k === 'core' ? coreMass(s) >= g.v : s.runEnergy >= g.v;
  if (won) return 'won';
  if (lim !== null && s.time >= lim) return 'failed';
  return 'running';
}

export interface LabResult {
  kind: LabRun['kind'];
  id: string;
  status: LabStatus | 'left';
  /** sim seconds the sandbox ran */
  time: number;
  score: number;
  /** daily: a new personal best */
  pb: boolean;
  /** experiment: first time it was beaten */
  first: boolean;
  quarks: number;
}

/**
 * Close the sandbox and hand back the main run, with anything earned inside
 * carried over: discoveries, quarks from finds, rewards, daily score.
 */
export function endLab(s: GameState, now = Date.now()): { main: GameState; result: LabResult } | null {
  const L = s.lab;
  if (!L) return null;
  const st = labStatus(s);
  const main = L.main;
  const res: LabResult = { kind: L.kind, id: L.id, status: st === 'running' ? 'left' : st, time: s.time, score: s.runEnergy, pb: false, first: false, quarks: 0 };

  // lifetime things found inside carry back
  for (const sym of s.discovered) if (!main.discovered.includes(sym)) main.discovered.push(sym);
  for (const a of s.achievements) if (!main.achievements.includes(a)) main.achievements.push(a);
  for (const k of Object.keys(s.made)) main.made[k] = Math.max(main.made[k] ?? 0, s.made[k]);
  main.rings = Math.max(main.rings, s.rings);
  for (const k of Object.keys(s.bmade)) main.bmade[k] = Math.max(main.bmade[k] ?? 0, s.bmade[k]);
  // isotopes sealed in the Hot Cell during the experiment are kept (both copies decayed alike)
  for (const k of Object.keys(s.hot)) main.hot[k] = Math.max(main.hot[k] ?? 0, s.hot[k]);
  if (main.ironAt < 0 && main.discovered.includes('Fe')) main.ironAt = main.collapses;
  main.quarks += Math.max(0, s.quarks - L.quarks0);
  main.lifetimeEnergy += s.runEnergy;
  main.settings = s.settings;
  main.seenIntro = true;

  if (L.kind === 'exp' && st === 'won') {
    res.first = main.expDone[L.id] === undefined;
    main.expDone[L.id] = Math.min(main.expDone[L.id] ?? Infinity, s.time);
  }
  if (L.kind === 'daily' && st === 'done') {
    const day = Number(L.id);
    const d = main.daily;
    if (d.day !== day) {
      d.day = day;
      d.dayBest = 0;
      res.quarks += DAILY_QUARKS; // first finish of the day
    }
    if (s.runEnergy > d.best) {
      if (d.best > 0) res.quarks += DAILY_PB_QUARKS;
      d.best = s.runEnergy;
      res.pb = true;
    }
    d.dayBest = Math.max(d.dayBest, s.runEnergy);
    const h = d.history.find((x) => x.day === day);
    if (h) h.score = Math.max(h.score, s.runEnergy);
    else d.history.unshift({ day, score: s.runEnergy });
    d.history = d.history.slice(0, 14);
    main.quarks += res.quarks;
  }
  main.lastSeen = now;
  return { main, result: res };
}
