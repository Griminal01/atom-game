/**
 * Headless balance bot. Plays greedily (best value-per-cost purchase) and
 * records when each element is discovered. Used by `npm run balance` and the
 * pacing test.
 */
import { buyAllResearch, buyChannel, tapBunch, buyPerk, buyRefinement, publishPaper, catchExotic, collapse, levelScientist, placeComponent, recruitScientist, resolveHoyle, upgradeComponent } from '../src/core/actions';
import {
  ALL_CHANNEL_IDS, barrierOf, canCollapse, colliderStats, channelCost, channelUnlocked, computeMods, nextDiscovery, placeCost,
  paperCost, refineCost, refineUnlocked, researchFrontier, stardustGain, upgradeCost,
} from '../src/core/rules';
import { REFINEMENTS } from '../src/data/refinements';
import { tick } from '../src/core/sim';
import { levelReactions, step } from '../src/core/auto';
import { setPid, steeringOpen } from '../src/core/steering';
import { nextStation, sealHot, sproOpen } from '../src/core/sprocess';
import { featureOpen } from '../src/data/ladder';
import { newGame, type GameState } from '../src/core/state';
import { COMPONENTS, ringOf } from '../src/data/components';
import { PERKS } from '../src/data/perks';
import { RPERKS } from '../src/data/remnants';
import { STARS, starsUnlocked } from '../src/data/stars';
import { buyRPerk, canSupernova, remnantGain, remnantOf, supernova, NOVA_REQUIRES } from '../src/core/supernova';
import { bestFreeze, freezeFlood } from '../src/core/rprocess';
import { CHANDRA, coreMass } from '../src/core/rules';
import { SCIENTISTS } from '../src/data/scientists';
import { fmtEnergy, fmtTime } from '../src/core/format';

interface Action { label: string; cost: number; apply: (s: GameState) => boolean }

const HORIZON = 90;
let LOCK = false;
/** the sim minute of the last by-hand levelling pass */
let handMin = -1;
/** the half-hour of the run when the bot last sealed isotopes into the Hot Cell */
let sealSlot = -1;
/** coarser projections and fewer decisions for long multi-run campaigns */
let FAST = false;
const CHECKPOINTS = [60, 120, 300, 600, 1200, 1800, 2700, 3600, 5400, 7200, 7800, 9000, 10800, 12600, 14400];
let STEP = 3;
const TRACE_FROM = Number(process.env.TRACE_FROM ?? -1);
// past polonium: purchases per re-plan, and how far beyond the bank a candidate may cost
const LATE_GUARD = Number(process.env.LATE_GUARD ?? 40);
const LATE_REACH = Number(process.env.LATE_REACH ?? 50);
const MAX_COLLAPSES = Number(process.env.MAX_COLLAPSES ?? Infinity);
const LIVE = !!process.env.LIVE;
function say(log: string[], line: string): void { log.push(line); if (LIVE) console.log(line); }

function candidates(s: GameState): Action[] {
  const m = computeMods(s);
  const out: Action[] = [];
  for (const id of ALL_CHANNEL_IDS) {
    if (!channelUnlocked(s, id, m)) continue;
    if (LOCK && ['alpha3', 'cno', 'calpha'].includes(id)) continue;
    out.push({ label: `ch:${id}`, cost: channelCost(s, id, m), apply: (x) => buyChannel(x, id) > 0 });
  }
  s.slots.forEach((sl, i) => {
    if (sl) out.push({ label: `up:${sl.t}@${i}`, cost: upgradeCost(s, i), apply: (x) => upgradeComponent(x, i) > 0 });
  });
  const empty = s.slots.map((sl, i) => (sl || ringOf(i) >= s.rings ? -1 : i)).filter((i) => i >= 0);
  // a couple of empty slots per ring is plenty to judge a placement: the rest are the same choice
  const perRing = new Map<number, number[]>();
  for (const i of empty) { const r = ringOf(i); const l = perRing.get(r) ?? []; if (!FAST || l.length < 2) l.push(i); perRing.set(r, l); }
  const picks = [...perRing.values()].flat();
  for (const c of COMPONENTS) {
    for (const i of picks) {
      out.push({ label: `place:${c.id}@${i}`, cost: placeCost(s, c.id, m, ringOf(i)), apply: (x) => placeComponent(x, i, c.id) > 0 });
    }
  }
  return out;
}

function value(s: GameState, rate: number): number {
  const goal = nextDiscovery(s);
  // a player saves Data for the next few nodes in view, not the whole tree
  const left = researchFrontier(s).slice(0, 4).reduce((a, r) => a + r.cost, 0);
  let v = s.runEnergy + Math.min(s.data, left) * Math.max(rate, 1e6) * 3;
  if (goal) v += ((s.made[goal.sym] ?? 0) / goal.threshold) * Math.max(rate, 1e6) * 1500;
  return v;
}

function project(s: GameState, rate: number): number {
  const c = structuredClone(s);
  for (let t = 0; t < HORIZON; t += STEP) tick(c, STEP, { offline: true });
  return value(c, rate);
}

function decide(s: GameState, rate: number): void {
  // after a supernova, Stardust also arrives mid-run (fission at freeze-out): spend it as it comes
  if (s.supernovae > 0) { spendStardust(s); spendRemnant(s); }
  // research: buy everything affordable; then, when the next node is far off, sink spare Data
  buyAllResearch(s);
  const next = researchFrontier(s)[0]?.cost ?? Infinity;
  if (next > s.data * 4) {
    for (let k = 0; k < 20; k++) {
      if (paperCost(s.papers) <= s.data * 0.25) { publishPaper(s); continue; }
      const r = [...REFINEMENTS].sort((a, b) => refineCost(s, a.id) - refineCost(s, b.id))[0];
      if (refineUnlocked(s) && refineCost(s, r.id) <= s.data * 0.25) { buyRefinement(s, r.id); continue; }
      break;
    }
  }
  // John Adams and Stanisław Ulam only save taps and thought (the bot never tires of them): his quarks stay with the calibration
  for (const sc of SCIENTISTS) if (sc.id !== 'adams' && sc.id !== 'ulam') recruitScientist(s, sc.id);
  for (const sc of SCIENTISTS) if (sc.id !== 'adams' && sc.id !== 'ulam') levelScientist(s, sc.id);
  // once beam steering is open, a player spends a minute tuning the loop (not perfectly)
  if (steeringOpen(s) && s.pid.kp === 1 && s.pid.ki === 0) setPid(s, { kp: 2.5, ki: 0.9, kd: 0.8 });
  if (featureOpen(s, 'rods') && s.rodPid.kp === 1 && s.rodPid.ki === 0) setPid(s, { kp: 3, ki: 0.9, kd: 0.5 }, 'rods');
  // the s-process: a player re-aims at the next element after each find (until the Exposure
  // Controller does it), and now and then seals the long-lived branch isotopes into the Hot Cell
  if (sproOpen(s)) {
    const m0 = computeMods(s);
    const nx = nextStation(s);
    if (!(m0.autoAim && s.spro.auto) && nx >= 0) s.spro.aim = nx;
    if (featureOpen(s, 'hotcell') && Math.floor(s.time / 1800) !== sealSlot) {
      sealSlot = Math.floor(s.time / 1800);
      for (const sym of ['Ni', 'Sm', 'Co', 'Kr']) sealHot(s, sym);
    }
  }
  // before the PLC Sequencer arrives (Star Ladder), a player levels the reactions by hand
  // (an idle player glances in now and then, so a few levels a minute, not a perfect sweep)
  if (!computeMods(s).autoBuy && s.channels.source > 0 && Math.floor(s.time / 60) !== handMin) { levelReactions(s, computeMods(s), 0.7, 8); handMin = Math.floor(s.time / 60); }

  // a player always opens a newly unlocked channel once it's cheap
  {
    const m0 = computeMods(s);
    for (const id of ALL_CHANNEL_IDS) {
      if (s.channels[id] === 0 && channelUnlocked(s, id, m0) && channelCost(s, id, m0) < Math.max(s.energy * 0.5, rate * 60)) buyChannel(s, id);
    }
    // ...and, in the stellar-burning era, saves up for one that's a short wait away rather than frittering the energy
    for (const id of ALL_CHANNEL_IDS) {
      if (FAST && m0.massiveStar && s.channels[id] === 0 && channelUnlocked(s, id, m0) && channelCost(s, id, m0) < rate * 1800) {
        if (buyChannel(s, id) === 0) return;
      }
    }
  }
  // a player sees "needs X MeV beam" and raises the weaker of bend/accel
  const m = computeMods(s);
  const st = colliderStats(s, m);
  const blocked = ALL_CHANNEL_IDS.some((id) => channelUnlocked(s, id, m) && barrierOf(id, m) > st.beam);
  if (blocked) {
    const want = st.bend <= st.accel ? 'dipole' : 'rf';
    const idx = s.slots.findIndex((x) => x?.t === want);
    if (idx >= 0) { if (upgradeCost(s, idx) <= s.energy) upgradeComponent(s, idx); else if (upgradeCost(s, idx) < rate * 300) return; }
  }
  const late = FAST && s.discovered.includes(NOVA_REQUIRES);
  for (let guard = 0; guard < (late ? LATE_GUARD : 40); guard++) {
    const base = project(s, rate);
    let best: Action | null = null;
    let bestScore = 0;
    for (const a of candidates(s)) {
      if (a.cost > (late ? s.energy * LATE_REACH + rate * 60 : s.energy * 50 + rate * 600)) continue; // too far off to matter
      const c = structuredClone(s);
      c.energy = Math.max(c.energy, a.cost); // evaluate as if affordable
      if (!a.apply(c)) continue;
      c.energy -= Math.max(0, a.cost - s.energy); // undo the fake top-up so value is fair
      const gain = project(c, rate) - base + a.cost; // spending is not a loss of value
      const score = gain / a.cost;
      if (score > bestScore) { bestScore = score; best = a; }
    }
    if (!best || best.cost > s.energy) return; // wait for the best thing
    best.apply(s);
  }
}

export interface BotResult {
  log: string[];
  /** seconds from start of the session when each element was first discovered */
  found: Record<string, number>;
  collapse: { t: number; gain: number } | null;
  /** deep copies of the state at the requested seconds */
  snapshots: Record<number, GameState>;
  runs: { t: number; gain: number; len: number; reached: string }[];
}

/** Perks in the order a sensible player lights them, then the cheapest repeatable ones. */
function spendStardust(s: GameState): void {
  for (const id of ['cosmic', 'core', 'massive']) { buyPerk(s, 'core'); buyPerk(s, id); }
  for (let k = 0; k < 200; k++) {
    const opts = PERKS.filter((p) => (s.perks[p.id] ?? 0) < p.max && (!p.links.length || p.links.some((q) => (s.perks[q] ?? 0) > 0)))
      .sort((a, b) => a.cost(s.perks[a.id] ?? 0) - b.cost(s.perks[b.id] ?? 0));
    if (!opts.length || !buyPerk(s, opts[0].id)) break;
  }
}

/** Remnant Mass: the trunk first, then the cheapest open perk, until nothing is affordable. */
function spendRemnant(s: GameState): void {
  for (let k = 0; k < 200; k++) {
    const opts = RPERKS.filter((p) => (s.rperks[p.id] ?? 0) < p.max)
      .sort((a, b) => (a.branch === 'trunk' ? 0 : 1) - (b.branch === 'trunk' ? 0 : 1) || a.cost(s.rperks[a.id] ?? 0) - b.cost(s.rperks[b.id] ?? 0));
    if (!opts.some((p) => buyRPerk(s, p.id))) break;
  }
}

/**
 * The star a player picks at a collapse once polonium is in: a massive one, so the run can end in a
 * supernova. Alternates neutron stars and black holes to open both remnant branches.
 */
function novaStar(s: GameState): string | undefined {
  if (!s.discovered.includes('Po') || !featureOpen(s, 'starpick')) return undefined;
  const open = STARS.slice(0, starsUnlocked(s.collapses + 1)).map((x) => x.id).filter((id) => remnantOf(id));
  if (!open.length) return undefined;
  const want = s.supernovae % 2 === 0 ? 'bh' : 'ns';
  return [...open].reverse().find((id) => remnantOf(id) === want) ?? open[open.length - 1];
}

/**
 * multi: keep collapsing whenever Stardust per hour of the run has peaked (the usual prestige
 * rule of thumb), spending Stardust on perks each time. Used to pace Phase 2 across many runs.
 */
export function simulate(opts: { from?: GameState; active?: boolean; lock?: boolean; hours?: number; collapseAfter?: number; snapshotAt?: number[]; multi?: boolean; quiet?: boolean; onHour?: (t: number, s: GameState) => void; onMinute?: (t: number, s: GameState) => void } = {}): BotResult {
  const active = !!opts.active;
  LOCK = !!opts.lock;
  FAST = !!opts.multi;
  STEP = FAST ? 9 : 3;
  const found: Record<string, number> = {};
  let collapseInfo: BotResult['collapse'] = null;
  const s = opts.from ? structuredClone(opts.from) : newGame(0);
  const log: string[] = [];
  const seen = new Set(s.discovered);
  let rate = 0;
  let collapsedAt = 0;
  const T = (opts.hours ?? 4.5) * 3600;
  let nextDecide = 0;
  let lastReport = 0;
  const snapshots: Record<number, GameState> = {};
  let lastFind = 0;
  let sMark = { sym: '', f: 0 };
  let capAt = s.stats.captures;
  const runs: { t: number; gain: number; len: number; reached: string }[] = [];
  for (let t = 0; t < T; t += 1) {
    if (opts.snapshotAt?.includes(t)) snapshots[t] = structuredClone(s);
    if (opts.onHour && t > 0 && t % 3600 === 0) opts.onHour(t, s);
    if (opts.onMinute && t % 60 === 0) opts.onMinute(t, s);
    // a new game is hand-fired until the Ion Source is built: tap about 4 times a second
    if (s.channels.source === 0) { for (let k = 0; k < 4; k++) tapBunch(s, false); if (t % 2 === 0) decide(s, rate); }
    // past polonium, income dwarfs any one purchase: re-planning every minute instead of every
    // 12 s changes little and keeps the long Phase 4 campaigns fast enough to tune against
    if (t >= nextDecide) { decide(s, rate); nextDecide = t + (FAST ? (s.discovered.includes(NOVA_REQUIRES) ? 60 : 12) : 5); }
    const r = step(s, 1);
    rate = rate * 0.9 + r.energy * 0.1;
    for (const e of r.events) {
      if (active && e.k === 'exotic') catchExotic(s, e.kind);
      if (active && e.k === 'hoyle') resolveHoyle(s, 'good');
    }
    for (const d of s.discovered) if (!seen.has(d)) {
      seen.add(d);
      found[d] = t;
      lastFind = t;
      say(log, `${fmtTime(t).padStart(8)}  discovered ${d.padEnd(3)} energy/s ${fmtEnergy(rate)}`);
    }
    if (CHECKPOINTS.includes(t) && !opts.quiet) {
      const m = computeMods(s); const c = colliderStats(s, m);
      log.push(`  @${fmtTime(t).padStart(7)}  income ${fmtEnergy(rate)}/s  total ${fmtEnergy(s.runEnergy)}  lv ${Object.entries(s.channels).filter(([, v]) => v).map(([k, v]) => k + v).join(' ')}  beam ${c.beam.toFixed(1)} lumi ${c.lumi.toFixed(1)} eff ${c.eff.toFixed(2)} res ${s.research.length}  [${s.slots.map((x) => x ? x.t.slice(0, 2) + x.l : '·').join(' ')}]`);
    }
    if (!LOCK && !opts.quiet && t - lastReport >= (t < 600 ? 60 : 900)) {
      lastReport = t;
      const m = computeMods(s);
      log.push(`${fmtTime(t).padStart(8)}  rate ${fmtEnergy(rate)}/s  lv ${JSON.stringify(s.channels)}  slots ${s.slots.map((x) => x ? x.t.slice(0, 2) + x.l : '·').join(' ')}  data ${s.data.toFixed(0)} res ${s.research.length} dust≈${stardustGain(s, m)}`);
    }
    if (TRACE_FROM >= 0 && t >= TRACE_FROM && t % 60 === 0) {
      const m = computeMods(s); const c = colliderStats(s, m);
      log.push(`TRACE ${fmtTime(t).padStart(8)} run ${fmtTime(s.time)} inc ${rate.toExponential(1)} pp ${s.channels.pp} src ${s.channels.source} beam ${c.beam.toExponential(1)} boost ${c.boost.toFixed(1)} lumi ${c.lumi.toExponential(1)} allRate ${m.allRate.toExponential(1)} energyM ${m.energy.toExponential(1)} res ${s.research.length} ref ${JSON.stringify(s.refine)} papers ${s.papers}`);
    }
    // in the s-process era progress shows as the next element's bar filling: a player waits while it still moves
    if (opts.multi && sproOpen(s) && t % 600 === 0) {
      const d = nextDiscovery(s);
      const f = d ? (s.made[d.sym] ?? 0) / d.threshold : 0;
      if (d && d.sym === sMark.sym && f - sMark.f > 0.02) lastFind = Math.max(lastFind, t - 10 * 60);
      sMark = { sym: d?.sym ?? '', f };
    }
    // a supernova's flood: start it at once and freeze at the best moment (the Controller does it later)
    if (s.flood) {
      s.flood.on = true;
      if (s.flood.t >= bestFreeze(s.flood.k)) {
        const r = freezeFlood(s);
        // fission pays Stardust into a bare constellation: a player spends it straight away
        if (r) { spendStardust(s); spendRemnant(s); }
        if (r) say(log, `${fmtTime(t).padStart(8)}  FREEZE-OUT R=${r.R.toFixed(0)} actinides ${JSON.stringify(Object.fromEntries(Object.entries(s.act).map(([k, v]) => [k, Number((v as number).toExponential(2))])))}`);
      }
    }
    if (opts.multi && t % 30 === 0 && canSupernova(s)) {
      const runT = s.time;
      const g = remnantGain(s);
      if (runT > 30 * 60 && t - lastFind > 20 * 60 && (g >= Math.max(1, s.totalRemnantMass * 0.5) || runT > 12 * 3600)) {
        const star = s.star;
        const r = supernova(s, novaStar(s));
        if (r) {
          runs.push({ t, gain: r.gain, len: runT, reached: s.discovered[s.discovered.length - 1] });
          say(log, `${fmtTime(t).padStart(8)}  SUPERNOVA #${s.supernovae} of ${star} after ${fmtTime(runT)} +${r.gain} RM (total ${s.totalRemnantMass}) ${r.remnant.k} → ${s.star}`);
          spendRemnant(s);
          spendStardust(s);
          continue;
        }
      }
    }
    // with polonium in, a player on a massive star holds the collapse until the core is ready to go supernova
    // (only once the core is well on its way: a weak post-supernova run just collapses to rebuild)
    const holdForNova = s.discovered.includes('Po') && !!remnantOf(s.star) && coreMass(s) < CHANDRA && coreMass(s) > 0.8 * CHANDRA && s.time < 30 * 3600;
    if (opts.multi && !holdForNova && canCollapse(s) && t % 30 === 0) {
      const runT = s.time;
      const g = stardustGain(s);
      // a player collapses once progress stalls and the gain is a real step up (after a supernova,
      // against the Stardust earned since it: the constellation it wiped is being rebuilt)
      const ref = s.supernovae ? s.dustSinceNova : s.totalStardust;
      if (s.collapses < MAX_COLLAPSES && runT > 30 * 60 && t - lastFind > 20 * 60 && (g >= Math.max(5, ref * 0.6) || (runT > (sproOpen(s) ? 7 : 4) * 3600 && g >= ref * 0.25)) || (sproOpen(s) && runT > 12 * 3600 && g >= ref * 0.25)) {
        const got = collapse(s, novaStar(s));
        collapseInfo ??= { t, gain: got };
        runs.push({ t, gain: got, len: runT, reached: s.discovered[s.discovered.length - 1] });
        say(log, `${fmtTime(t).padStart(8)}  COLLAPSE #${s.collapses} after ${fmtTime(runT)} +${got} stardust (total ${s.totalStardust}) last found ${s.discovered[s.discovered.length - 1]}${sproOpen(s) ? ` captures ${(s.stats.captures - capAt).toExponential(1)}` : ''}`);
        capAt = s.stats.captures;
        spendStardust(s);
      }
    }
    if (!opts.multi && canCollapse(s) && !collapsedAt && t >= (opts.collapseAfter ?? 2 * 3600)) {
      const g = collapse(s);
      collapsedAt = t;
      collapseInfo = { t, gain: g };
      log.push(`${fmtTime(t).padStart(8)}  COLLAPSE +${g} stardust`);
      buyPerk(s, 'cosmic');
      for (let k = 0; k < 30; k++) for (const p of PERKS) buyPerk(s, p.id);
      log.push(`          perks ${JSON.stringify(s.perks)}`);
      seen.clear(); // report rediscoveries timing in run 2 as new ones only
      for (const d of s.discovered) seen.add(d);
    }
  }
  return { log, found, collapse: collapseInfo, snapshots, runs };
}
