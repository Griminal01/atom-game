/**
 * Phase 3: the s-process. Neutrons from the ¹³C Pocket and the ²²Ne Burner are caught by
 * iron-56 seeds, which climb the Chart of Nuclides one capture at a time, β⁻-decaying up
 * an element whenever they reach an unstable isotope, all the way to lead and bismuth.
 *
 * Model (deterministic, cheap enough for 10 Hz and the balance bot):
 * - Neutrons can't be stored. Each step's neutrons are shared among the stations in proportion
 *   to σ × nuclei (a station's weight is nuclei × captures / resistance); light "poisons"
 *   take the rest.
 * - Flux per mb: Φ = neutrons / (Σ weight + poison). A station's nuclei move on at rate Φ / t.
 * - Seeds are fed in so that each gets about τ neutrons: τ is set by the aim.
 * - At branch points a share p of nuclei captures on (more neutrons, more isotopes charted);
 *   the rest wait in a radioactive stock and decay on the game clock, giving off heat.
 * - Stations are processed heaviest first, so nuclei move at most one station per step and
 *   the neutron budget can't be overspent, whatever the step length (offline, bot).
 */
import { ELEMENT_BY_SYM } from '../data/elements';
import { featureOpen } from '../data/ladder';
import {
  STATIONS, STATION_INDEX, captureShare, capturesTo, decayTarget, gameHalf, type Branch,
} from '../data/nuclides';
import type { Mods } from './mods';
import { freshSpro, type GameState } from './state';

/** Energy released per neutron capture, MeV (neutron separation energies run 5–9 MeV). */
export const Q_CAPTURE = 6.5;
/**
 * Light-nucleus poisons (mostly ¹⁴N) compete with the seeds for neutrons. Their pull scales with
 * the neutron output, so the s-process speed depends on neutrons per seed, not on raw numbers:
 * with few seeds in the zone, nuclei climb at most 1 / (POISON_T × t) stations a second.
 */
export const POISON_T = 2;
/** Neutron density (log₁₀ cm⁻³) with only the ¹³C Pocket running, and with only the ²²Ne Burner. */
export const NN_LOW = 8;
export const NN_HIGH = 10;
/** Energy ×1.01 for every isotope on the Chart that your nuclei have passed through. */
export const CHART_BONUS = 1.01;
/** Aim: neutrons per seed = AIM_MARGIN × captures to the target + AIM_PAD. */
export const AIM_MARGIN = 1.25;
export const AIM_PAD = 4;

export interface SProStep {
  /** neutrons made this step */
  n: number;
  /** neutrons captured by the chain */
  used: number;
  /** seeds fed in */
  feed: number;
  /** neutron density, log₁₀ cm⁻³ */
  nn: number;
  /** decay heat released this step, MeV */
  heat: number;
}

export function sproOpen(s: GameState): boolean {
  return featureOpen(s, 'sprocess');
}

/** First station whose element isn't discovered yet, or -1 once all are. */
export function nextStation(s: GameState): number {
  for (let i = 0; i < STATIONS.length; i++) if (!s.discovered.includes(STATIONS[i].sym)) return i;
  return -1;
}

/** Station the exposure is aimed at now. */
export function aimStation(s: GameState, m: Mods): number {
  const next = nextStation(s);
  const follow = next < 0 ? STATIONS.length - 1 : next;
  // the Exposure Controller follows the next discovery; by hand, the aim stays where it was set
  if (s.spro.aim < 0 || (m.autoAim && s.spro.auto)) return follow;
  return Math.min(STATIONS.length - 1, s.spro.aim);
}

/** Neutrons per seed for an aim at station i. Past Bi the nuclei cycle, so lead needs a little extra. */
export function aimTau(i: number): number {
  return AIM_MARGIN * capturesTo(i) + AIM_PAD;
}

/** Neutron density, log₁₀ cm⁻³, from the mix of sources: ¹³C alone is slow, ²²Ne alone is dense. */
export function neutronDensity(share22: number, m: Mods): number {
  return NN_LOW + (NN_HIGH - NN_LOW) * Math.max(0, Math.min(1, share22)) + m.density;
}

/** Share of the neutron output that comes from the ²²Ne Burner, judged from capacity. */
export function share22From(n13: number, n22: number): number {
  return n13 + n22 > 0 ? n22 / (n13 + n22) : 0;
}

/** Captures needed per nucleus leaving station i (the climb, plus the capture route at a branch). */
function need(i: number, p: number): number {
  const st = STATIONS[i];
  return st.k + (st.branch ? p * st.branch.kc : 0);
}

/** Capture share at each station's branch point (0 without one). */
export function branchShares(nn: number): number[] {
  const n = Math.pow(10, nn);
  return STATIONS.map((st) => (st.branch ? captureShare(st.branch, n) : 0));
}

export function sprocess(s: GameState, dt: number, m: Mods, eMult: number, share22: number): SProStep {
  const sp = s.spro;
  const N = Math.max(0, s.stocks.n);
  s.stocks.n = 0; // free neutrons don't keep
  front = nextStation(s);
  const nn = neutronDensity(share22, m);
  const res: SProStep = { n: N, used: 0, feed: 0, nn, heat: 0 };
  const L = STATIONS.length;
  const shares = branchShares(nn);

  if (N > 0) {
    // seeds: inherited iron first, then this run's own core (which eases photodisintegration)
    const want = N / aimTau(aimStation(s, m));
    const fromMetal = Math.min(s.metal, want);
    s.metal -= fromMetal;
    const fromCore = Math.min(Math.max(0, s.stocks.fe56), want - fromMetal);
    s.stocks.fe56 -= fromCore;
    res.feed = fromMetal + fromCore;
    sp.x[0] += res.feed;

    let S = 0;
    for (let i = 0; i < L; i++) {
      const st = STATIONS[i];
      if (st.k > 0 && sp.x[i] > 0) S += (sp.x[i] * need(i, shares[i]) * m.capture) / st.t;
    }
    const phi = N / (S + (POISON_T * m.poison * N) / dt);
    for (let i = L - 1; i >= 0; i--) {
      const x = sp.x[i];
      if (x <= 0) continue;
      const st = STATIONS[i];
      const ex = st.k === 0 ? x : x * -Math.expm1((-phi * m.capture) / st.t);
      if (ex <= 0) continue;
      sp.x[i] -= ex;
      res.used += ex * st.k;
      if (st.branch) {
        const cap = ex * shares[i];
        if (cap > 0) {
          res.used += cap * st.branch.kc;
          s.bmade[st.sym] = (s.bmade[st.sym] ?? 0) + cap;
          arrive(s, i + 1, cap);
        }
        sp.w[i] += ex - cap;
        if (st.sym === 'Bi' && front < 0) s.made.Po = (s.made.Po ?? 0) + (ex - cap);
      } else {
        arrive(s, i + 1, ex);
      }
    }
  }

  // nuclei parked at branch points decay on the game clock (1 day = 5 s)
  for (let i = 0; i < L; i++) {
    const b = STATIONS[i].branch;
    const w = sp.w[i];
    if (!b || w <= 0) continue;
    const d = w * -Math.expm1((-Math.LN2 * dt) / gameHalf(b));
    sp.w[i] -= d;
    arrive(s, decayTarget(i), d);
    res.heat += d * b.q;
  }

  const e = (res.used * Q_CAPTURE + res.heat * m.decay) * eMult;
  s.energy += e;
  s.runEnergy += e;
  s.lifetimeEnergy += e;
  s.stats.captures += res.used;
  return res;
}

/** First undiscovered station this step (-1 once all are): nuclei past it aren't counted yet. */
let front = -1;

function arrive(s: GameState, i: number, n: number): void {
  if (n <= 0 || i >= STATIONS.length) return;
  s.spro.x[i] += n;
  // only the frontier and behind it count: an element's bar fills once the chain is there, so a
  // big overshoot can't pre-fill everything past it
  if (front >= 0 && i > front) return;
  const sym = STATIONS[i].sym;
  s.made[sym] = (s.made[sym] ?? 0) + n;
}

// ---------- the Hot Cell ----------

function hotBranch(sym: string): Branch | undefined {
  return STATIONS[STATION_INDEX[sym]]?.branch;
}

/** Decay heat of the Hot Cell, MeV per second. */
export function hotHeat(s: GameState): number {
  let h = 0;
  for (const sym in s.hot) {
    const b = hotBranch(sym);
    if (b) h += (s.hot[sym] * Math.LN2 * b.q) / gameHalf(b);
  }
  return h;
}

/** Energy multiplier from the Hot Cell's heat. */
export function hotMult(s: GameState, m: Mods): number {
  const h = hotHeat(s);
  return h > 0 ? 1 + m.hotCell * Math.log10(1 + h) : 1;
}

/** The Hot Cell's isotopes decay with time, whatever the run. */
export function hotDecay(s: GameState, dt: number): void {
  for (const sym in s.hot) {
    const b = hotBranch(sym);
    if (!b) { delete s.hot[sym]; continue; }
    s.hot[sym] *= Math.exp((-Math.LN2 * dt) / gameHalf(b));
    if (s.hot[sym] < 1) delete s.hot[sym];
  }
}

/** Seal one branch point's parked isotopes into the Hot Cell. Returns atoms sealed. */
export function sealHot(s: GameState, sym: string): number {
  const i = STATION_INDEX[sym];
  if (i === undefined || !STATIONS[i].branch || !featureOpen(s, 'hotcell')) return 0;
  const n = s.spro.w[i];
  if (n < 1) return 0;
  s.spro.w[i] = 0;
  s.hot[sym] = (s.hot[sym] ?? 0) + n;
  return n;
}

// ---------- the Chart ----------

/** Lifetime atoms down a capture route before its isotopes count as charted. */
export function chartBranchAt(sym: string): number {
  return Math.max(1e6, (DISCOVERY_AT[sym] ?? 1e10) * 0.05);
}

/** Isotope cells on the Chart the player's nuclei have passed through. */
export function chartedCells(s: GameState): number {
  if (!sproOpen(s)) return 0;
  // runs inside every computeMods: count cells arithmetically rather than building the lists
  const found = new Set(s.discovered);
  let n = 0;
  for (const st of STATIONS) {
    if (!found.has(st.sym)) continue;
    n += st.k + 1; // stationCells(st).length
    const b = st.branch;
    if (b && !b.noCapture && (s.bmade[st.sym] ?? 0) >= chartBranchAt(st.sym)) n += Math.max(0, b.kc); // branchCells(st).length
  }
  return n;
}

export function chartMult(s: GameState): number {
  return Math.pow(CHART_BONUS, chartedCells(s));
}

// ---------- discoveries and the collapse ----------

/** Atoms needed to discover each element past iron (lifetime, so every star's exposure adds up). */
export const S_KNEE_Z = 39;
/** Neutrons to capture, aimed at zirconium, to find it; each later element costs S_GROW times more. */
export const S_COST0 = 8e18;
export const S_GROW = 1.16;
/** Polonium-210 is only ever a short-lived by-product of the Pb–Bi cycle, so its bar is shorter. */
const S_NECK: Record<string, number> = { Po: 0.6 };
/** Neutron cost of finding element z with the exposure aimed at it (past yttrium). */
export function sCost(z: number, sym: string): number {
  return S_COST0 * Math.pow(S_GROW, z - (S_KNEE_Z + 1)) * (S_NECK[sym] ?? 1);
}
const round2 = (x: number) => Number(x.toPrecision(2));
/** Atoms at the knee: what yttrium's neutron cost buys at its own aim. */
export const S_KNEE_AT = round2(S_COST0 / S_GROW / aimTau(STATION_INDEX.Y));
export const DISCOVERY_AT: Record<string, number> = {};
for (const st of STATIONS) if (st.z > 28) DISCOVERY_AT[st.sym] = sDiscoveryAt(st.z, st.sym);
DISCOVERY_AT.Po = sDiscoveryAt(84, 'Po');

/**
 * Atoms an element past iron needs. Up to yttrium the bar climbs steeply, about as far as the
 * first star's neutrons reach. Past it each bar is a neutron cost (growing gently) shared over the
 * captures each seed needs, so the deep elements ask for fewer atoms but just as much exposure,
 * like the Sun's own s-process abundances falling away beyond each magic peak.
 */
export function sDiscoveryAt(z: number, sym: string): number {
  if (z <= S_KNEE_Z) return round2(1e11 * Math.pow(S_KNEE_AT / 1e11, (z - 29) / (S_KNEE_Z - 29)));
  const i = sym === 'Po' ? STATIONS.length - 1 : STATION_INDEX[sym];
  return round2(sCost(z, sym) / aimTau(i));
}

/** At a collapse: the iron core joins the seed pool for the next star; the s-process zone empties. */
export function sproCollapse(s: GameState, m: Mods): void {
  if (sproOpen(s)) s.metal = s.metal * m.seedKeep + Math.max(0, s.stocks.fe56 + s.stocks.co56 + s.stocks.ni56);
  const { aim, auto } = s.spro;
  s.spro = { ...freshSpro(), aim, auto };
}

/** Name of the element at a station, for the UI. */
export function stationName(i: number): string {
  return ELEMENT_BY_SYM[STATIONS[i].sym].name;
}
