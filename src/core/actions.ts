import { featureOpen } from '../data/ladder';
import type { ChannelId } from '../data/channels';
import { STARS, defaultStar, starsUnlocked } from '../data/stars';
import { COMP_BY_ID, ringOf, type CompType } from '../data/components';
import { PERK_BY_ID } from '../data/perks';
import { PAPER_TITLES } from '../data/refinements';
import { RESEARCH_BY_ID } from '../data/research';
import { SCIENTIST_BY_ID } from '../data/scientists';
import {
  canCollapse, channelCost, colliderStats, perkCost, channelUnlocked, computeMods, maxAffordable, placeCostAt, placeLevelFor,
  paperCost, refineCost, refineMaxAffordable, refineUnlocked, researchAvailable, researchFrontier, stardustGain, upgradeCost, upgradeMaxAffordable, sellValue, researchFrozen,
} from './rules';
import { burst, addAtoms, type ExoticKind, type TickResult } from './sim';
import { sproCollapse } from './sprocess';
import { recordBlueprint } from './engineer';
import { freshChannels, freshSlots, freshStocks, type GameState } from './state';

export function buyChannel(s: GameState, id: ChannelId, mode: 1 | 10 | 0 = 1): number {
  const m = computeMods(s);
  if (!channelUnlocked(s, id, m)) return 0;
  const n = mode === 0 ? maxAffordable(s, id, m) : mode;
  if (n <= 0) return 0;
  const cost = channelCost(s, id, m, n);
  if (cost > s.energy) return 0;
  s.energy -= cost;
  s.channels[id] += n;
  return n;
}

/**
 * Place a part in an empty slot. The buy mode places it at a level in one go: ×10 is a
 * Lv 10 part (the part plus nine upgrades), MAX the highest level the energy pays for.
 * Returns the level placed at, or 0 if it couldn't be placed.
 */
export function placeComponent(s: GameState, slot: number, t: CompType, mode: 1 | 10 | 0 = 1): number {
  const ring = ringOf(slot);
  if (s.slots[slot] || ring < 0 || ring >= s.rings) return 0;
  const m = computeMods(s);
  const lvl = placeLevelFor(s, t, mode, m, ring);
  const cost = placeCostAt(s, t, m, ring, lvl);
  if (cost > s.energy) return 0;
  s.energy -= cost;
  s.slots[slot] = { t, l: lvl, q: 0 };
  return lvl;
}

/** Upgrade the part in a slot: 1 or 10 levels, or (mode 0) as many as the energy on hand pays for. */
export function upgradeComponent(s: GameState, slot: number, mode: 1 | 10 | 0 = 1): number {
  const sl = s.slots[slot];
  if (!sl) return 0;
  const m = computeMods(s);
  const n = mode === 0 ? upgradeMaxAffordable(s, slot, m) : mode;
  if (n <= 0) return 0;
  const cost = upgradeCost(s, slot, m, n);
  if (cost > s.energy) return 0;
  s.energy -= cost;
  sl.l += n;
  return n;
}

/** Sell the part in a slot for part of what it cost, leaving the slot empty for something else. */
export function sellComponent(s: GameState, slot: number): number {
  const sl = s.slots[slot];
  if (!sl || sl.q > s.time) return 0; // vent a quenched magnet first
  const v = sellValue(s, slot);
  s.energy += v;
  s.slots[slot] = null;
  return v;
}

/** Swap two slots (free): lets players rearrange for adjacency bonuses. */
/** Heat share of cooling that "Upgrade all" won't push a non-cryo part past. */
export const UPGRADE_ALL_HEAT = 1;

/**
 * Upgrade every ring part by the buy mode's step (×1 or ×10), cheapest first, skipping
 * any that would overheat the ring. In MAX mode it buys single levels, always the
 * cheapest on the ring, until the energy runs out: the energy is spread, not sunk into
 * one part. Returns levels bought.
 */
export function upgradeAll(s: GameState, mode: 1 | 10 | 0): number {
  const m = computeMods(s);
  const n = mode === 0 ? 1 : mode;
  const cool = (i: number) => {
    const sl = s.slots[i]!;
    if (sl.t === 'cryo') return true;
    const before = colliderStats(s, m).ratio;
    sl.l += n;
    const after = colliderStats(s, m).ratio;
    sl.l -= n;
    return after <= Math.max(UPGRADE_ALL_HEAT, before);
  };
  const built = () => s.slots.map((_, i) => i).filter((i) => {
    const sl = s.slots[i];
    const r = ringOf(i);
    return !!sl && r >= 0 && r < s.rings && sl.q <= s.time;
  });
  let bought = 0;
  if (mode !== 0) {
    const order = built().sort((a, b) => upgradeCost(s, a, m, n) - upgradeCost(s, b, m, n));
    for (const i of order) {
      if (upgradeCost(s, i, m, n) > s.energy || !cool(i)) continue;
      bought += upgradeComponent(s, i, mode);
    }
    return bought;
  }
  const parts = built();
  const hot = new Set<number>(); // parts that would overheat the ring: they stay hot as others level
  for (let k = 0; k < 5000; k++) {
    let best = -1, bestCost = Infinity;
    for (const i of parts) {
      if (hot.has(i)) continue;
      const c = upgradeCost(s, i, m);
      if (c < bestCost && c <= s.energy) { best = i; bestCost = c; }
    }
    if (best < 0) break;
    if (!cool(best)) { hot.add(best); continue; }
    if (!upgradeComponent(s, best)) break;
    if (s.slots[best]!.t === 'cryo') hot.clear(); // more cooling: try them again
    bought++;
  }
  return bought;
}

export function moveComponent(s: GameState, from: number, to: number): boolean {
  if (from === to || !s.slots[from]) return false;
  if (ringOf(to) >= s.rings) return false;
  const a = s.slots[from];
  s.slots[from] = s.slots[to];
  s.slots[to] = a;
  return true;
}

export function ventSlot(s: GameState, slot: number): boolean {
  const sl = s.slots[slot];
  if (!sl || sl.q <= s.time) return false;
  sl.q = 0;
  return true;
}

export { researchFrozen } from './rules';

export function buyResearch(s: GameState, id: string): boolean {
  const r = RESEARCH_BY_ID[id];
  if (!r || !researchAvailable(s, id) || s.data < r.cost || researchFrozen(s)) return false;
  s.data -= r.cost;
  s.research.push(id);
  return true;
}

/** Buy every affordable node, cheapest first, including ones the purchases open up. Returns ids bought. */
export function buyAllResearch(s: GameState): string[] {
  const got: string[] = [];
  for (;;) {
    const next = researchFrontier(s).find((r) => r.cost <= s.data);
    if (!next || !buyResearch(s, next.id)) break; // e.g. Grant Freeze: nothing can be bought
    got.push(next.id);
  }
  return got;
}

/** Buy `count` levels of a refinement (0 = as many as affordable). Returns levels bought. */
export function buyRefinement(s: GameState, id: string, count = 1): number {
  if (!refineUnlocked(s)) return 0;
  const n = count === 0 ? refineMaxAffordable(s, id) : count;
  if (n <= 0) return 0;
  const cost = refineCost(s, id, n);
  if (cost > s.data) return 0;
  s.data -= cost;
  s.refine[id] = (s.refine[id] ?? 0) + n;
  return n;
}

/** Publish a paper: Data → +1 Quark and a permanent energy bonus. Returns the title, or null. */
export function publishPaper(s: GameState): string | null {
  const cost = paperCost(s.papers);
  if (s.data < cost || s.lab || !featureOpen(s, 'refine')) return null;
  s.data -= cost;
  const title = PAPER_TITLES[s.papers % PAPER_TITLES.length];
  s.papers += 1;
  s.quarks += 1;
  return title;
}

/**
 * A scientist joins once their element has been discovered (ever). Bethe, Hoyle and Ulam (no unlock
 * element) found the lab; everyone else arrives with the Collaboration on the Star Ladder.
 */
export function scientistAvailable(s: GameState, id: string): boolean {
  const sc = SCIENTIST_BY_ID[id];
  if (sc?.unlockIf) return featureOpen(s, 'scientists') && sc.unlockIf(s.lab ? s.lab.main : s);
  const u = sc?.unlock;
  return !u || (featureOpen(s, 'scientists') && s.discovered.includes(u));
}

export function recruitScientist(s: GameState, id: string): boolean {
  const sc = SCIENTIST_BY_ID[id];
  if (!sc || s.lab || (s.scientists[id] ?? 0) > 0 || s.quarks < sc.recruitQuarks || !scientistAvailable(s, id)) return false;
  s.quarks -= sc.recruitQuarks;
  s.scientists[id] = 1;
  return true;
}

export function levelScientist(s: GameState, id: string): boolean {
  const sc = SCIENTIST_BY_ID[id];
  const l = s.scientists[id] ?? 0;
  if (!sc || l <= 0 || s.lab || (sc.max !== undefined && l >= sc.max)) return false;
  const cost = sc.levelCost(l);
  if (s.data < cost) return false;
  s.data -= cost;
  s.scientists[id] = l + 1;
  return true;
}

export function buyPerk(s: GameState, id: string): boolean {
  const p = PERK_BY_ID[id];
  const l = s.perks[id] ?? 0;
  if (!p || l >= p.max || s.lab) return false;
  if (p.links.length && !p.links.some((q) => (s.perks[q] ?? 0) > 0)) return false;
  const cost = perkCost(s, id, l);
  if (s.stardust < cost) return false;
  s.stardust -= cost;
  s.perks[id] = l + 1;
  return true;
}

/**
 * Stellar Collapse: trade this run for Stardust. A new star ignites: the next class in order,
 * or once every class has burned, the one the player picks.
 */
export function collapse(s: GameState, nextStar?: string): number {
  if (!canCollapse(s)) return 0;
  const gain = stardustGain(s);
  s.stardust += gain;
  s.totalStardust += gain;
  s.dustSinceNova += gain;
  s.collapses += 1;
  const open = STARS.slice(0, starsUnlocked(s.collapses)).map((x) => x.id);
  s.star = featureOpen(s, 'starpick') && nextStar && open.includes(nextStar) ? nextStar : defaultStar(s.collapses);
  const m = computeMods(s);
  sproCollapse(s, m); // the iron core seeds the next star (before the stocks reset)
  recordBlueprint(s); // John Adams remembers the ring before it goes
  s.energy = m.startEnergy;
  s.runEnergy = 0;
  s.stocks = freshStocks();
  s.channels = freshChannels();
  s.channels.source = 1; // the source survives the collapse: the hand-fired start is a one-time lesson
  s.slots = freshSlots();
  // Adams Lv 2 starts rebuilding on his own
  s.rebuild = !!s.blueprint && m.engineer >= 2 && s.settings.autoRebuild;
  s.research = [];
  s.refine = {};
  s.autoAt = 0;
  s.data = 0;
  s.buffs = [];
  s.combo = 0;
  s.time = 0;
  s.hoyleAt = 0;
  s.hoylePending = 0;
  s.exoticAt = 120;
  s.orbit = 0; // a new ring starts centred
  // Gamma-ray Burst (Remnant tree): each run opens with a burst of energy
  if (m.grb > 1) s.buffs.push({ k: 'energy', mult: m.grb, until: 600, label: `Gamma-ray burst ×${m.grb}` });
  return gain;
}

// ---------- active play ----------

/** A tapped bunch: instant production. `onBeat` comes from the UI rhythm check. */
export function tapBunch(s: GameState, onBeat: boolean): TickResult {
  const m = computeMods(s);
  if (onBeat) {
    s.combo = Math.min(50, s.combo + 1);
    s.bestCombo = Math.max(s.bestCombo, s.combo);
  } else {
    s.combo = Math.floor(s.combo / 2);
  }
  s.stats.taps++;
  const seconds = 0.6 * m.tap * (1 + s.combo * 0.1);
  return burst(s, seconds);
}

export function decayCombo(s: GameState): void {
  s.combo = 0;
}

export type HoyleGrade = 'perfect' | 'good' | 'miss';

/** Resolve a Hoyle window: a burst of carbon made straight from ⁴He stock. */
export function resolveHoyle(s: GameState, grade: HoyleGrade): number {
  if (!s.hoylePending) return 0;
  s.hoylePending = 0;
  const m = computeMods(s);
  const mult = grade === 'perfect' ? 3 : grade === 'good' ? 1.5 : 0.3;
  if (grade === 'perfect') s.stats.hoylePerfect++;
  // carbon equal to ~60 s of a boosted triple-alpha, at least 3 atoms
  const base = Math.max(3, 0.04 * Math.max(1, s.channels.alpha3) * 60 * m.channel.alpha3 * m.allRate);
  const c = base * mult * m.hoyleReward;
  addAtoms(s, 'c12', c);
  const e = c * 7.275e6 * m.energy;
  s.energy += e;
  s.runEnergy += e;
  s.lifetimeEnergy += e;
  return c;
}

export interface ExoticReward { title: string; text: string }

export function catchExotic(s: GameState, kind: ExoticKind): ExoticReward {
  s.stats.exotics++;
  switch (kind) {
    case 'higgs':
      s.buffs.push({ k: 'energy', mult: 3, until: s.time + 30, label: 'Higgs ×3 energy' });
      return { title: 'Higgs boson!', text: '×3 energy for 30 s' };
    case 'muon':
      s.buffs.push({ k: 'rate', mult: 4, until: s.time + 20, label: 'Muon catalysis ×4' });
      return { title: 'Muon catalysis!', text: 'Muons let nuclei sit closer together: ×4 reactions for 20 s' };
    case 'tetraquark': {
      burst(s, 120);
      return { title: 'Tetraquark!', text: 'Instant 2 minutes of production' };
    }
    case 'pentaquark':
      s.quarks += 3;
      return { title: 'Pentaquark!', text: '+3 Quarks' };
    case 'darkmatter':
      s.buffs.push({ k: 'data', mult: 5, until: s.time + 60, label: 'Dark matter ×5 data' });
      s.quarks += 1;
      return { title: 'Dark matter candidate?!', text: '×5 Data for 60 s and +1 Quark' };
  }
}

export const COMPONENT_NAMES = Object.fromEntries(Object.values(COMP_BY_ID).map((c) => [c.id, c.name]));
