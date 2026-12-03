import { CHANNELS, CHANNEL_BY_ID, type ChannelId } from '../data/channels';
import { BASE_COOLING, COMP_BY_ID, IP_SLOT, type CompType } from '../data/components';
import { PERKS } from '../data/perks';
import { RESEARCH_BY_ID } from '../data/research';
import { SCIENTISTS } from '../data/scientists';
import { baseMods, type Mods } from './mods';
import type { GameState } from './state';

// ---------- discovery ----------

export interface DiscoveryDef {
  sym: string;
  threshold: number;
  quarks: number;
  hint: string;
}

/** The order the slice reveals elements, with atoms needed to confirm each. */
export const DISCOVERIES: DiscoveryDef[] = [
  { sym: 'He', threshold: 400, quarks: 5, hint: 'Fuse ³He + ³He' },
  { sym: 'C', threshold: 40, quarks: 5, hint: 'Triple-alpha through the Hoyle resonance' },
  { sym: 'N', threshold: 25, quarks: 5, hint: 'Run the CNO cycle: it slowly turns C into N' },
  { sym: 'O', threshold: 60, quarks: 10, hint: 'Alpha capture on carbon' },
  { sym: 'Li', threshold: 50, quarks: 8, hint: 'Spallation: smash oxygen with fast protons' },
  { sym: 'B', threshold: 60, quarks: 8, hint: 'Spallation fragments' },
  { sym: 'Be', threshold: 25, quarks: 8, hint: 'Spallation fragments (the rarest)' },
];

export function nextDiscovery(s: GameState): DiscoveryDef | null {
  const m = computeMods(s);
  for (const d of DISCOVERIES) {
    if (s.discovered.includes(d.sym)) continue;
    if (['Li', 'Be', 'B'].includes(d.sym) && !m.spallation) continue;
    return d;
  }
  return null;
}

/** Energy multiplier from discovered elements: +15% each, compounding. */
export const DISCOVERY_BONUS = 1.15;
export function discoveryMult(s: GameState): number {
  return Math.pow(DISCOVERY_BONUS, Math.max(0, s.discovered.length - 1));
}

// ---------- mods ----------

export function computeMods(s: GameState): Mods {
  const m = baseMods();
  for (const id of s.research) RESEARCH_BY_ID[id]?.apply(m);
  for (const sc of SCIENTISTS) {
    const l = s.scientists[sc.id] ?? 0;
    if (l > 0) sc.apply(m, l);
  }
  for (const p of PERKS) {
    const l = s.perks[p.id] ?? 0;
    if (l > 0) p.apply(m, l);
  }
  for (const b of s.buffs) {
    if (b.until <= s.time) continue;
    if (b.k === 'energy') m.energy *= b.mult;
    if (b.k === 'rate') m.allRate *= b.mult;
    if (b.k === 'data') m.data *= b.mult;
  }
  return m;
}

// ---------- collider ----------

/** Component strength per level: linear, doubling every 25 levels. */
export function power(level: number): number {
  return level * Math.pow(2, Math.floor(level / 25));
}

export interface SlotStat {
  out: number;
  heat: number;
  bonus: number; // adjacency multiplier
  active: boolean;
}

export interface ColliderStats {
  bend: number; // MeV
  accel: number; // MeV
  beam: number; // MeV
  lumi: number;
  heat: number;
  cooling: number;
  ratio: number;
  eff: number;
  dataRate: number;
  slots: SlotStat[];
}

export function colliderStats(s: GameState, m: Mods): ColliderStats {
  const n = s.slots.length;
  let bend = 0, accel = 0, quad = 0, heat = 0, cooling = BASE_COOLING, data = 0;
  const slots: SlotStat[] = [];
  for (let i = 0; i < n; i++) {
    const sl = s.slots[i];
    if (!sl) { slots.push({ out: 0, heat: 0, bonus: 1, active: false }); continue; }
    const active = sl.q <= s.time;
    const left = s.slots[(i - 1 + n) % n];
    const right = s.slots[(i + 1) % n];
    const nb = [left, right];
    let bonus = 1;
    for (const o of nb) {
      if (!o || o.q > s.time) continue;
      if (o.t === 'cryo' && sl.t !== 'cryo') bonus *= 1.25;
      if (sl.t === 'quad' && o.t === 'dipole') bonus *= 1.5;
      if (sl.t === 'rf' && o.t === 'rf') bonus *= 1.2;
    }
    if (sl.t === 'detector' && i === IP_SLOT) bonus *= 2;
    const def = COMP_BY_ID[sl.t];
    const out = active ? def.base * power(sl.l) * bonus * typeMult(sl.t, m) : 0;
    const h = active ? def.heat * sl.l : 0;
    slots.push({ out, heat: h, bonus, active });
    heat += h;
    switch (sl.t) {
      case 'dipole': bend += out; break;
      case 'rf': accel += out; break;
      case 'quad': quad += out; break;
      case 'cryo': cooling += out; break;
      case 'detector': data += out; break;
    }
  }
  heat *= m.heat;
  const ratio = heat / cooling;
  const eff = ratio > 1 ? 1 / ratio : 1;
  const beam = Math.min(bend, accel);
  const lumi = 1 + quad;
  return { bend, accel, beam, lumi, heat, cooling, ratio, eff, dataRate: data, slots };
}

function typeMult(t: CompType, m: Mods): number {
  switch (t) {
    case 'dipole': return m.dipole;
    case 'rf': return m.rf;
    case 'quad': return m.quad;
    case 'cryo': return m.cryo;
    case 'detector': return m.detector * m.data;
  }
}

// ---------- channels ----------

export function channelUnlocked(s: GameState, id: ChannelId, m: Mods): boolean {
  const def = CHANNEL_BY_ID[id];
  if (!def.unlock) return true;
  if (def.unlock === 'cosmic') return m.spallation;
  if (def.unlock === 'D') return (s.made.D ?? 0) > 0;
  if (def.unlock === 'He3') return (s.made.He3 ?? 0) > 0;
  return s.discovered.includes(def.unlock);
}

export function barrierOf(id: ChannelId, m: Mods): number {
  return CHANNEL_BY_ID[id].barrier * m.barrier;
}

/** Cross-section grows with beam energy above the barrier (Gamow-style). */
export function crossSection(beam: number, barrier: number): number {
  if (barrier <= 0) return 1;
  if (beam < barrier) return 0;
  return Math.pow(beam / barrier, 0.5);
}

/** ×2 output every 25 levels. */
export const MILESTONE_EVERY = 25;

export function milestoneMult(level: number): number {
  return Math.pow(2, Math.floor(level / MILESTONE_EVERY));
}

export function nextMilestone(level: number): number {
  return (Math.floor(level / MILESTONE_EVERY) + 1) * MILESTONE_EVERY;
}

/** Ion Source beam current in mA: multiplies every proton-fed channel. */
export function beamCurrent(s: GameState, m: Mods): number {
  const l = s.channels.source;
  return Math.pow(2, (l - 1) / 12) * m.channel.source;
}

/** Max reactions per second for a channel, before input limits. */
export function channelCapacity(s: GameState, id: ChannelId, m: Mods, c: ColliderStats): number {
  const lvl = s.channels[id];
  if (lvl <= 0 || !channelUnlocked(s, id, m)) return 0;
  const def = CHANNEL_BY_ID[id];
  if (id === 'source') return beamCurrent(s, m);
  let rate = def.baseRate * lvl * milestoneMult(lvl) * m.allRate * m.channel[id];
  if (def.pfed) rate *= beamCurrent(s, m);
  {
    rate *= c.lumi * c.eff * crossSection(c.beam, barrierOf(id, m));
    rate *= 1 + s.combo * 0.02; // resonance
  }
  if (id === 'cno') {
    const cat = s.stocks.c12 + s.stocks.n14 + s.stocks.o16;
    rate *= Math.log10(1 + cat / 20);
  }
  return rate;
}

export function channelCost(s: GameState, id: ChannelId, m: Mods, count = 1): number {
  const def = CHANNEL_BY_ID[id];
  const l = s.channels[id];
  // geometric series
  const g = def.growth;
  const first = def.baseCost * Math.pow(g, l) * m.costDiscount;
  return count === 1 ? first : (first * (Math.pow(g, count) - 1)) / (g - 1);
}

export function maxAffordable(s: GameState, id: ChannelId, m: Mods): number {
  const def = CHANNEL_BY_ID[id];
  const g = def.growth;
  const first = def.baseCost * Math.pow(g, s.channels[id]) * m.costDiscount;
  if (s.energy < first) return 0;
  return Math.floor(Math.log(1 + (s.energy * (g - 1)) / first) / Math.log(g));
}

// ---------- collider costs ----------

export function placeCost(s: GameState, t: CompType): number {
  const def = COMP_BY_ID[t];
  const count = s.slots.filter((x) => x && x.t === t).length;
  return def.placeBase * Math.pow(def.placeGrowth, count);
}

export function upgradeCost(s: GameState, slot: number): number {
  const sl = s.slots[slot];
  if (!sl) return Infinity;
  const def = COMP_BY_ID[sl.t];
  return def.upBase * Math.pow(def.upGrowth, sl.l);
}

// ---------- research / scientists / perks ----------

export function researchAvailable(s: GameState, id: string): boolean {
  const r = RESEARCH_BY_ID[id];
  return !!r && !s.research.includes(id) && r.req.every((q) => s.research.includes(q));
}

// ---------- prestige ----------

export const COLLAPSE_BASE = 1e21;

export function stardustGain(s: GameState, m = computeMods(s)): number {
  if (s.runEnergy < COLLAPSE_BASE) return 0;
  return Math.floor(Math.pow(s.runEnergy / COLLAPSE_BASE, 0.3) * 3 * m.stardust);
}

/** Element that must be discovered before the first prestige layer opens. */
export const COLLAPSE_REQUIRES = 'O';

export function canCollapse(s: GameState): boolean {
  return s.discovered.includes(COLLAPSE_REQUIRES) && stardustGain(s) >= 1;
}

export const ALL_CHANNEL_IDS = CHANNELS.map((c) => c.id);
