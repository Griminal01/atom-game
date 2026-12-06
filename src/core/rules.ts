import { featureOpen } from '../data/ladder';
import { ELEMENT_BY_SYM } from '../data/elements';
import { STATIONS } from '../data/nuclides';
import { STAR_BY_ID } from '../data/stars';
import { DISCOVERY_AT, chartMult, hotMult } from './sprocess';
import { focusMult } from './steering';
import { CHANNELS, CHANNEL_BY_ID, type ChannelId } from '../data/channels';
import { BASE_COOLING, COMP_BY_ID, RINGS, isIP, ringOf, type CompType } from '../data/components';
import { PERKS } from '../data/perks';
import { PAPER_ENERGY, REFINEMENTS, REFINE_UNLOCK, paperCost } from '../data/refinements';
import { RESEARCH, RESEARCH_BY_ID } from '../data/research';
import { labMods } from './experiments';
import { ACTINIDE_AT, ACTINIDE_HINTS, ACTINIDE_ORDER, ACTINIDE_QUARKS } from '../data/actinides';
import { RPERKS } from '../data/remnants';
import { chainMult } from './chains';
import { rChartMult } from './rprocess';
import { pidQuality } from './steering';
import { SCIENTISTS } from '../data/scientists';
import { baseMods, type Mods } from './mods';
import type { GameState } from './state';

// ---------- discovery ----------

export interface DiscoveryDef {
  sym: string;
  threshold: number;
  quarks: number;
  hint: string;
  /** channels that make it; the goal is only offered once one of them is unlocked */
  via?: ChannelId[];
  /** found only after this one: the s-process frontier climbs the Chart element by element */
  after?: string;
}

const S_VIA: ChannelId[] = ['n13c', 'n22ne'];
function S_QUARKS(z: number): number {
  return 10 + Math.round((z - 29) / 2);
}
const S_HINTS: Record<string, string> = {
  Cu: 'Feed iron seeds neutrons: three captures and a β⁻ decay make cobalt, then nickel, then copper',
  Sr: 'Magic N = 50: strontium-88 barely catches neutrons, so nuclei pile up here (the first s-process peak)',
  Y: 'Push nuclei past the N = 50 bottleneck at strontium-88',
  Tc: 'No stable isotope, yet Merrill saw it in red giants in 1952: proof that stars make it right now',
  Ba: 'Magic N = 82: the second s-process peak. Barium stars are polluted by it',
  Pm: 'No stable isotope: ¹⁴⁷Pm is a branch point. It captures or decays, depending on neutron density',
  Au: 'The s-process makes only about 6% of gold. The rest needs neutron-star mergers',
  Pb: 'Lead-208 is doubly magic (Z = 82, N = 126): the third peak, where the s-process piles up',
  Bi: 'Get past lead-208, the hardest bottleneck on the chart: a long, heavy exposure',
  Po: 'Bismuth-210 decays to polonium-210, which falls back to lead: the Pb–Bi cycle that ends the s-process',
};

/** The order the slice reveals elements, with atoms needed to confirm each. */
export const DISCOVERIES: DiscoveryDef[] = [
  { sym: 'He', threshold: 400, quarks: 5, hint: 'Fuse ³He + ³He' },
  { sym: 'C', threshold: 40, quarks: 5, hint: 'Triple-alpha through the Hoyle resonance' },
  { sym: 'N', threshold: 25, quarks: 5, hint: 'Run the CNO cycle: it slowly turns C into N' },
  { sym: 'O', threshold: 60, quarks: 10, hint: 'Alpha capture on carbon' },
  { sym: 'Li', threshold: 50, quarks: 8, hint: 'Spallation: smash oxygen with fast protons' },
  { sym: 'B', threshold: 60, quarks: 8, hint: 'Spallation fragments' },
  { sym: 'Be', threshold: 25, quarks: 8, hint: 'Spallation fragments (the rarest)' },
  // Phase 2: stellar burning. Odd-Z elements come off side branches.
  { sym: 'Ne', threshold: 60, quarks: 10, hint: 'Carbon burning: fuse two carbon nuclei', via: ['cc'] },
  { sym: 'F', threshold: 30, quarks: 8, hint: 'Fluorine Forge: nitrogen + helium, then a proton', via: ['nalpha'] },
  { sym: 'Na', threshold: 40, quarks: 8, hint: 'The proton branch of carbon burning', via: ['ccna'] },
  { sym: 'Mg', threshold: 60, quarks: 10, hint: 'Neon burning: alpha capture on neon', via: ['nealpha'] },
  { sym: 'Al', threshold: 40, quarks: 8, hint: 'The Mg–Al cycle: protons on magnesium', via: ['mgp'] },
  { sym: 'Si', threshold: 80, quarks: 10, hint: 'Oxygen burning: fuse two oxygen nuclei', via: ['oo'] },
  { sym: 'P', threshold: 40, quarks: 8, hint: 'The proton branch of oxygen burning', via: ['oop'] },
  { sym: 'S', threshold: 80, quarks: 10, hint: 'Alpha capture on silicon', via: ['sialpha'] },
  { sym: 'Cl', threshold: 40, quarks: 8, hint: 'Proton capture on sulfur', via: ['sp'] },
  { sym: 'Ar', threshold: 80, quarks: 10, hint: 'Climb the alpha ladder: sulfur + helium', via: ['salpha'] },
  { sym: 'K', threshold: 40, quarks: 8, hint: 'Proton capture on argon', via: ['arp'] },
  { sym: 'Ca', threshold: 100, quarks: 12, hint: 'Alpha ladder: argon + helium', via: ['aralpha'] },
  { sym: 'Sc', threshold: 30, quarks: 10, hint: 'Proton capture on calcium', via: ['cap'] },
  { sym: 'Ti', threshold: 80, quarks: 12, hint: 'Alpha ladder: calcium + helium', via: ['caalpha'] },
  { sym: 'V', threshold: 30, quarks: 10, hint: 'Proton capture on titanium', via: ['tip'] },
  { sym: 'Cr', threshold: 80, quarks: 12, hint: 'Alpha ladder: titanium + helium', via: ['tialpha'] },
  { sym: 'Mn', threshold: 30, quarks: 10, hint: 'Proton capture on chromium', via: ['crp'] },
  { sym: 'Ni', threshold: 100, quarks: 15, hint: 'The last rung: chromium + two alphas', via: ['cralpha'] },
  { sym: 'Co', threshold: 60, quarks: 15, hint: 'Wait: nickel-56 decays to cobalt-56 (half-life 6 days)', via: ['cralpha'] },
  { sym: 'Fe', threshold: 150, quarks: 25, hint: 'Wait: cobalt-56 decays to iron-56 (half-life 77 days)', via: ['cralpha'] },
  // Phase 3: the s-process, element by element up the Chart of Nuclides
  ...STATIONS.filter((st) => st.z > 28).map((st, i, a): DiscoveryDef => ({
    sym: st.sym, threshold: DISCOVERY_AT[st.sym], quarks: S_QUARKS(st.z), hint: S_HINTS[st.sym] ?? `Neutron capture: aim the exposure at ${ELEMENT_BY_SYM[st.sym].name.toLowerCase()} on the Chart`, via: S_VIA,
    after: i > 0 ? a[i - 1].sym : 'Fe',
  })),
  { sym: 'Po', threshold: DISCOVERY_AT.Po, quarks: 60, hint: S_HINTS.Po, via: S_VIA, after: 'Bi' },
  // Phase 4: the r-process makes Th and U; the decay chains make the rest, in the order physics sets
  ...ACTINIDE_ORDER.map((sym, i): DiscoveryDef => ({
    sym, threshold: ACTINIDE_AT[sym], quarks: ACTINIDE_QUARKS[sym], hint: ACTINIDE_HINTS[sym], after: i ? ACTINIDE_ORDER[i - 1] : 'Po',
  })),
];

export function nextDiscovery(s: GameState): DiscoveryDef | null {
  const m = computeMods(s);
  for (const d of DISCOVERIES) {
    if (s.discovered.includes(d.sym)) continue;
    if (['Li', 'Be', 'B'].includes(d.sym) && !m.spallation) continue;
    if (d.via && !d.via.some((id) => channelUnlocked(s, id, m))) continue;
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

/** Each achievement adds this much to the energy multiplier, forever. */
export const ACH_BONUS = 0.02;

export function computeMods(s: GameState): Mods {
  const m = baseMods();
  for (const id of s.research) RESEARCH_BY_ID[id]?.apply(m);
  for (const r of REFINEMENTS) {
    const l = s.refine[r.id] ?? 0;
    if (l > 0) r.apply(m, l);
  }
  if (s.papers > 0) m.energy *= Math.pow(PAPER_ENERGY, s.papers);
  if (s.achievements.length) m.energy *= 1 + ACH_BONUS * s.achievements.length;
  for (const sc of SCIENTISTS) {
    const l = s.scientists[sc.id] ?? 0;
    if (l > 0) sc.apply(m, l);
  }
  for (const p of PERKS) {
    const l = s.perks[p.id] ?? 0;
    if (l > 0) p.apply(m, l);
  }
  // Phase 4: the Remnant tree (never reset), its branches strengthened by Bell Burnell and Schwarzschild
  for (const p of RPERKS) {
    const l = s.rperks[p.id] ?? 0;
    if (l > 0) p.apply(m, l, p.branch === 'pulsar' ? m.pulsarBoost : p.branch === 'accretion' ? m.accretionBoost : 1);
  }
  labMods(s, m);
  // the star's s-process character: low-mass AGB stars run the ¹³C pocket, massive ones the ²²Ne burner
  const sp = STAR_BY_ID[s.star]?.sp;
  if (sp) { m.channel.n13c *= sp.c13; m.channel.n22ne *= sp.ne22; }
  m.energy *= chartMult(s) * hotMult(s, m) * chainMult(s, m) * rChartMult(s);
  m.autoAim = featureOpen(s, 'autoaim');
  m.autoFreeze = featureOpen(s, 'freezeout');
  // Control Rods: a well-tuned loop holds the pile closer to critical, so it can run harder
  if (featureOpen(s, 'rods')) m.okloPower *= 1 + 2 * pidQuality(s.rodPid, 'rods');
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

export interface RingStat {
  bend: number;
  accel: number;
  quad: number;
}

export interface ColliderStats {
  bend: number; // MeV, Booster
  accel: number; // MeV, Booster
  /** Synchrotron energy multiplier (1 with no Synchrotron) */
  boost: number;
  rings: RingStat[];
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
  let heat = 0, cooling = BASE_COOLING, data = 0;
  const slots: SlotStat[] = [];
  const rs: RingStat[] = RINGS.map(() => ({ bend: 0, accel: 0, quad: 0 }));
  for (let i = 0; i < s.slots.length; i++) {
    const sl = s.slots[i];
    const ri = ringOf(i);
    if (!sl || ri < 0 || ri >= s.rings) { slots.push({ out: 0, heat: 0, bonus: 1, active: false }); continue; }
    const { start, n } = RINGS[ri];
    const active = sl.q <= s.time;
    // neighbours wrap round their own ring
    const left = s.slots[start + ((i - start - 1 + n) % n)];
    const right = s.slots[start + ((i - start + 1) % n)];
    const nb = [left, right];
    let bonus = 1;
    for (const o of nb) {
      if (!o || o.q > s.time) continue;
      if (o.t === 'cryo' && sl.t !== 'cryo') bonus *= 1 + 0.25 * m.adjacency;
      if (sl.t === 'quad' && o.t === 'dipole') bonus *= 1 + 0.5 * m.adjacency;
      if (sl.t === 'rf' && o.t === 'rf') bonus *= 1 + 0.2 * m.adjacency;
    }
    if (sl.t === 'detector' && isIP(i)) bonus *= m.ipBonus;
    const def = COMP_BY_ID[sl.t];
    const out = active ? def.base * power(sl.l) * bonus * typeMult(sl.t, m) : 0;
    const h = active ? def.heat * sl.l : 0;
    slots.push({ out, heat: h, bonus, active });
    heat += h;
    const r = rs[ri];
    switch (sl.t) {
      case 'dipole': r.bend += out; break;
      case 'rf': r.accel += out; break;
      case 'quad': r.quad += out; break;
      case 'cryo': cooling += out; break;
      case 'detector': data += out; break;
    }
  }
  heat *= m.heat;
  const ratio = heat / cooling;
  const eff = ratio > 1 ? 1 / ratio : 1;
  const b = rs[0];
  // the Synchrotron multiplies the injected beam by its own (weaker of bend/accel) gain
  // the Synchrotron multiplies the Booster's beam, with diminishing returns: ×4 at 50, ×12 at 1000
  const boost = s.rings > 1 ? Math.pow(1 + Math.min(rs[1].bend, rs[1].accel), SYNCH_EXP) : 1;
  const beam = Math.min(b.bend, b.accel) * boost;
  const rawLumi = rs.slice(0, s.rings).reduce((a, r) => a * (1 + r.quad), 1);
  // past the knee, focusing harder squeezes out less and less extra luminosity
  // a well-centred orbit (beam steering) collides more often: applied after the knee, so it always counts
  const lumi = (rawLumi <= LUMI_KNEE ? rawLumi : LUMI_KNEE * Math.pow(rawLumi / LUMI_KNEE, LUMI_TAIL)) * focusMult(s);
  return { bend: b.bend, accel: b.accel, boost, rings: rs, beam, lumi, heat, cooling, ratio, eff, dataRate: data, slots };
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
  if (def.unlock === 'massive') return m.massiveStar;
  if (def.unlock === 'D') return (s.made.D ?? 0) > 0;
  if (def.unlock === 'He3') return (s.made.He3 ?? 0) > 0;
  if (def.unlock === 'sprocess') return featureOpen(s, 'sprocess');
  return s.discovered.includes(def.unlock);
}

export function barrierOf(id: ChannelId, m: Mods): number {
  return CHANNEL_BY_ID[id].barrier * m.barrier;
}

/** Cross-section grows with beam energy above the barrier (Gamow-style). */
/** Beam/barrier ratio where the cross-section stops growing as √ratio, and the slower growth past it. */
export const XS_KNEE = 1e4;
export const XS_TAIL = 0.08;

/** Luminosity where quadrupole focusing starts to saturate, and the slower growth past it. */
export const LUMI_KNEE = 1e3;
export const LUMI_TAIL = 0.3;

/** How strongly Synchrotron strength turns into beam energy. */
export const SYNCH_EXP = 0.36;

export function crossSection(beam: number, barrier: number): number {
  if (barrier <= 0) return 1;
  if (beam < barrier) return 0;
  const r = beam / barrier;
  // well above the barrier the cross-section levels off: more beam stops buying much more fusion
  if (r <= XS_KNEE) return Math.sqrt(r);
  return Math.sqrt(XS_KNEE) * Math.pow(r / XS_KNEE, XS_TAIL);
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
/** Beam current from the Ion Source. Before it's built, only hand-fired bunches carry protons. */
export function beamCurrent(s: GameState, m: Mods, manual = false): number {
  const l = s.channels.source;
  if (l <= 0) return manual ? m.channel.source : 0;
  return Math.pow(2, (l - 1) / 12) * m.channel.source;
}

/** Max reactions per second for a channel, before input limits. */
export function channelCapacity(s: GameState, id: ChannelId, m: Mods, c: ColliderStats, manual = false): number {
  const lvl = s.channels[id];
  if (lvl <= 0 || !channelUnlocked(s, id, m)) return 0;
  const def = CHANNEL_BY_ID[id];
  if (id === 'source') return beamCurrent(s, m);
  if (def.stellar) return def.baseRate * lvl * milestoneMult(lvl) * m.channel[id] * (id === 'oklo' ? m.okloPower : 1);
  let rate = def.baseRate * lvl * milestoneMult(lvl) * m.allRate * m.channel[id];
  if (def.pfed) rate *= beamCurrent(s, m, manual);
  {
    rate *= c.lumi * c.eff * crossSection(c.beam, barrierOf(id, m));
    rate *= 1 + s.combo * 0.02; // resonance
  }
  if (id === 'cno') {
    const cat = s.stocks.c12 + s.stocks.n14 + s.stocks.o16;
    rate *= Math.log10(1 + cat / 20);
  }
  if (id === 'spall') rate *= Math.log10(1 + s.stocks.o16 / 20); // thicker target, more hits
  return rate;
}

export function channelCost(s: GameState, id: ChannelId, m: Mods, count = 1): number {
  const def = CHANNEL_BY_ID[id];
  const l = s.channels[id];
  // geometric series
  const g = def.growth;
  if (id === 'source' && l === 0) {
    // building the source is the first big goal of a new game; later levels follow the curve
    const build = SOURCE_BUILD_COST * m.costDiscount;
    return count === 1 ? build : build + channelCost({ ...s, channels: { ...s.channels, source: 1 } }, id, m, count - 1);
  }
  const first = def.baseCost * Math.pow(g, l) * m.costDiscount;
  return count === 1 ? first : (first * (Math.pow(g, count) - 1)) / (g - 1);
}

export function maxAffordable(s: GameState, id: ChannelId, m: Mods): number {
  const def = CHANNEL_BY_ID[id];
  const g = def.growth;
  if (id === 'source' && s.channels.source === 0) {
    const build = SOURCE_BUILD_COST * m.costDiscount;
    if (s.energy < build) return 0;
    return 1 + maxAffordable({ ...s, energy: s.energy - build, channels: { ...s.channels, source: 1 } }, id, m);
  }
  const first = def.baseCost * Math.pow(g, s.channels[id]) * m.costDiscount;
  if (s.energy < first) return 0;
  return Math.floor(Math.log(1 + (s.energy * (g - 1)) / first) / Math.log(g));
}

/** One-off price of building the Ion Source in a brand-new game (eV). */
export const SOURCE_BUILD_COST = 5e8;

// ---------- collider costs ----------

/** Price of placing a component on a ring; each ring counts its own parts of that type. */
export function placeCost(s: GameState, t: CompType, m = computeMods(s), ring = 0): number {
  const def = COMP_BY_ID[t];
  const r = RINGS[ring];
  const count = s.slots.slice(r.start, r.start + r.n).filter((x) => x && x.t === t).length;
  return def.placeBase * Math.pow(def.placeGrowth, count) * m.compDiscount * r.costMult;
}

/** Price of placing a part and taking it straight to level `lvl`: the part plus levels 2..lvl. */
export function placeCostAt(s: GameState, t: CompType, m = computeMods(s), ring = 0, lvl = 1): number {
  const def = COMP_BY_ID[t];
  const n = Math.floor(lvl) - 1;
  const first = def.upBase * def.upGrowth * m.compDiscount * RINGS[ring].costMult; // Lv 1 → 2
  const ups = n <= 0 ? 0 : (first * (Math.pow(def.upGrowth, n) - 1)) / (def.upGrowth - 1);
  return placeCost(s, t, m, ring) + ups;
}

/** Highest level a new part can be placed at with the energy on hand (0: can't place it at all). */
export function placeMaxLevel(s: GameState, t: CompType, m = computeMods(s), ring = 0): number {
  const base = placeCost(s, t, m, ring);
  if (s.energy < base) return 0;
  const def = COMP_BY_ID[t];
  const first = def.upBase * def.upGrowth * m.compDiscount * RINGS[ring].costMult;
  const left = s.energy - base;
  if (left < first) return 1;
  let n = Math.max(1, Math.floor(Math.log(1 + (left * (def.upGrowth - 1)) / first) / Math.log(def.upGrowth)));
  while (n > 1 && placeCostAt(s, t, m, ring, n + 1) > s.energy) n--; // float rounding at the edge
  return n + 1;
}

/** Level a new part is placed at in a buy mode: ×1 → 1, ×10 → 10, MAX → as high as affordable. */
export function placeLevelFor(s: GameState, t: CompType, mode: 1 | 10 | 0, m = computeMods(s), ring = 0): number {
  return mode === 0 ? Math.max(1, placeMaxLevel(s, t, m, ring)) : mode;
}

/** Price of the next n levels of the part in a slot (a geometric series, like the reactions). */
export function upgradeCost(s: GameState, slot: number, m = computeMods(s), n = 1): number {
  const sl = s.slots[slot];
  if (!sl) return Infinity;
  const def = COMP_BY_ID[sl.t];
  const first = def.upBase * Math.pow(def.upGrowth, sl.l) * m.compDiscount * RINGS[ringOf(slot)].costMult;
  return n <= 1 ? first : (first * (Math.pow(def.upGrowth, n) - 1)) / (def.upGrowth - 1);
}

/** How many levels of the part in a slot the energy on hand pays for. */
export function upgradeMaxAffordable(s: GameState, slot: number, m = computeMods(s)): number {
  const sl = s.slots[slot];
  if (!sl) return 0;
  const first = upgradeCost(s, slot, m);
  if (s.energy < first) return 0;
  const g = COMP_BY_ID[sl.t].upGrowth;
  let n = Math.max(1, Math.floor(Math.log(1 + (s.energy * (g - 1)) / first) / Math.log(g)));
  while (n > 1 && upgradeCost(s, slot, m, n) > s.energy) n--; // float rounding at the edge
  return n;
}

/** Share of what a part cost (placing it and every upgrade, at today's prices) that selling it returns. */
export const SELL_REFUND = 0.5;

/** Energy back for selling the part in a slot. Always less than buying it again, so it can't be farmed. */
export function sellValue(s: GameState, slot: number, m = computeMods(s)): number {
  const sl = s.slots[slot];
  if (!sl) return 0;
  const def = COMP_BY_ID[sl.t];
  const ring = ringOf(slot);
  const r = RINGS[ring];
  const others = s.slots.slice(r.start, r.start + r.n).filter((x) => x && x.t === sl.t).length - 1;
  const k = m.compDiscount * r.costMult;
  const place = def.placeBase * Math.pow(def.placeGrowth, others) * k;
  const g = def.upGrowth;
  const ups = sl.l > 1 ? (def.upBase * k * (Math.pow(g, sl.l) - g)) / (g - 1) : 0; // levels 1 → l
  return SELL_REFUND * (place + ups);
}

// ---------- research / scientists / perks ----------

/** Cheapest-first list of tree nodes that can be bought right now (ignoring Data). */
/** Grant Freeze experiment: research is closed. Cheap check, called in tight loops. */
export function researchFrozen(s: GameState): boolean {
  return s.lab?.kind === 'exp' && s.lab.id === 'frozen';
}

export function researchFrontier(s: GameState): typeof RESEARCH {
  return RESEARCH.filter((r) => researchAvailable(s, r.id)).sort((a, b) => a.cost - b.cost);
}

/** How many nodes "Buy all" would get, buying cheapest-first as new ones open. */
export function buyAllPreview(s: GameState): { count: number; cost: number } {
  if (researchFrozen(s)) return { count: 0, cost: 0 };
  const owned = new Set(s.research);
  let data = s.data, count = 0, cost = 0;
  for (;;) {
    // same rules as buying: prerequisites owned and the Star Ladder rung open
    const next = RESEARCH.filter((r) => !owned.has(r.id) && r.req.every((q) => owned.has(q)) && (!r.gate || featureOpen(s, r.gate)) && r.cost <= data)
      .sort((a, b) => a.cost - b.cost)[0];
    if (!next) break;
    owned.add(next.id); data -= next.cost; cost += next.cost; count++;
  }
  return { count, cost };
}

export function refineUnlocked(s: GameState): boolean {
  return featureOpen(s, 'refine') && s.research.length >= REFINE_UNLOCK;
}

export function refineCost(s: GameState, id: string, count = 1): number {
  const r = REFINEMENTS.find((x) => x.id === id)!;
  const first = r.base * Math.pow(r.growth, s.refine[id] ?? 0);
  return count === 1 ? first : (first * (Math.pow(r.growth, count) - 1)) / (r.growth - 1);
}

export function refineMaxAffordable(s: GameState, id: string): number {
  const r = REFINEMENTS.find((x) => x.id === id)!;
  const first = refineCost(s, id);
  if (s.data < first) return 0;
  return Math.floor(Math.log(1 + (s.data * (r.growth - 1)) / first) / Math.log(r.growth));
}

export { paperCost };

export function researchAvailable(s: GameState, id: string): boolean {
  const r = RESEARCH_BY_ID[id];
  return !!r && !s.research.includes(id) && r.req.every((q) => s.research.includes(q)) && (!r.gate || featureOpen(s, r.gate));
}

// ---------- the Iron Wall ----------

/** Chandrasekhar limit, solar masses. */
export const CHANDRA = 1.44;
/** Iron-group atoms per in-game solar mass of core (a game scale, tuned for pacing). */
/** Iron-group atoms that make a Chandrasekhar-mass core. Mass grows with each order of magnitude. */
export const CORE_LIMIT_ATOMS = 3e18;
/** >1 makes the last orders of magnitude before the limit weigh more */
export const CORE_SHAPE = 2;
/** Share of gross income photodisintegration eats at the limit, and past it. */
export const PHOTO_AT_LIMIT = 0.6;
export const PHOTO_PAST_LIMIT = 0.9;
/** However well shielded, at least this share of the photodisintegration loss gets through. */
export const PHOTO_FLOOR = 0.3;

/** Iron core mass in solar masses: everything that has climbed to the top of the ladder. */
/** Iron-group atoms for a core of `msun` solar masses (inverse of coreMass). */
export function coreAtoms(msun: number): number {
  return Math.pow(1 + CORE_LIMIT_ATOMS, Math.pow(msun / CHANDRA, 1 / CORE_SHAPE)) - 1;
}

export function coreMass(s: GameState): number {
  const n = s.stocks.ni56 + s.stocks.co56 + s.stocks.fe56;
  return CHANDRA * Math.pow(Math.log10(1 + n) / Math.log10(1 + CORE_LIMIT_ATOMS), CORE_SHAPE);
}

/** Share of energy output lost to iron photodisintegration (⁵⁶Fe + γ → 13α + 4n, −124 MeV). */
export function photoShare(s: GameState, m: Mods): number {
  const r = coreMass(s) / CHANDRA;
  if (r <= 0) return 0;
  return (r >= 1 ? PHOTO_PAST_LIMIT : PHOTO_AT_LIMIT * r * r) * Math.max(PHOTO_FLOOR, m.photo);
}

/** Stardust multiplier for collapsing with a heavy iron core: ×3 at the Chandrasekhar limit. */
export function coreBonus(s: GameState, m = computeMods(s)): number {
  const r = Math.min(1, coreMass(s) / CHANDRA);
  return 1 + m.coreBonus * r * r;
}

// ---------- prestige ----------

export const COLLAPSE_BASE = 1e21;

export const STARDUST_K = 0.9;
/** past this many orders of magnitude above the base, Stardust grows ever more slowly */
export const STARDUST_KNEE = 8;
export const STARDUST_SOFT = 4;

export function stardustGain(s: GameState, m = computeMods(s)): number {
  if (s.runEnergy < COLLAPSE_BASE) return 0;
  // coefficient tuned so a ~2 h first run yields a few dozen Stardust
  // ratio^0.3 for the first few orders of magnitude, softening as runs climb dozens of orders higher
  let L = Math.log10(s.runEnergy / COLLAPSE_BASE);
  if (L > STARDUST_KNEE) L = STARDUST_KNEE + STARDUST_SOFT * Math.log1p((L - STARDUST_KNEE) / STARDUST_SOFT);
  return Math.floor(Math.pow(10, 0.3 * L) * STARDUST_K * m.stardust * coreBonus(s, m));
}

/** Element that must be discovered before the first prestige layer opens. */
export const COLLAPSE_REQUIRES = 'O';

export function canCollapse(s: GameState): boolean {
  return !s.lab && s.discovered.includes(COLLAPSE_REQUIRES) && stardustGain(s) >= 1;
}

/** Stardust for the next level of a constellation perk (Constellation Memory makes it cheaper). */
export function perkCost(s: GameState, id: string, l = s.perks[id] ?? 0, m = computeMods(s)): number {
  const p = PERKS.find((x) => x.id === id);
  return p ? Math.max(1, Math.ceil(p.cost(l) * m.perkCost)) : Infinity;
}

export const ALL_CHANNEL_IDS = CHANNELS.map((c) => c.id);
