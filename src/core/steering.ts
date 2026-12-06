import { featureOpen } from '../data/ladder';
import type { GameState } from './state';

/**
 * Beam steering. From the third Stellar Collapse (Star Ladder) the closed orbit drifts off
 * centre; a centred beam is better focused and collides more often. The player drags it back
 * by hand, or tunes a PID loop that holds it for them, on- and offline.
 *
 * The loop is real: a PID controller (derivative on measurement, anti-windup) driving a
 * corrector magnet, power supply and beam position monitor modelled as three first-order lags.
 * Its step response is simulated from the gains, and the quality of that response decides how
 * close to centre the loop can hold the orbit.
 */
export interface Pid { kp: number; ki: number; kd: number }

export const PID_DEFAULT: Pid = { kp: 1, ki: 0, kd: 0 };
/** slider ranges: min, max, step */
export const PID_RANGE: Record<keyof Pid, [number, number, number]> = { kp: [0, 10, 0.1], ki: [0, 5, 0.05], kd: [0, 3, 0.05] };

/** Seconds for an untended orbit to drift from centre to fully off. */
export const DRIFT_TIME = 240;
/** Luminosity bonus of a perfectly centred orbit. */
export const FOCUS_MAX = 0.4;
/** How much of the drift even a perfect loop can take out (sensor noise, ground motion). */
export const HOLD_BEST = 0.9;

export type Plant = 'beam' | 'rods';

interface PlantDef {
  /** three first-order lags, seconds */
  taus: number[];
  /** actuator limit */
  uMax: number;
  /** sensor latency, seconds: what makes greedy gains ring */
  dead: number;
}

const PLANTS: Record<Plant, PlantDef> = {
  /** corrector magnet, its power supply, the beam position monitor */
  beam: { taus: [1, 0.4, 0.15], uMax: 12, dead: 0.25 },
  /**
   * Phase 4's Control Rods: the rod drive, the delayed-neutron precursors (they set how fast a
   * reactor's power can follow the rods at all: the reason a reactor can be controlled) and the
   * ion chamber. The plant has no integral action, so a P-only loop always leaves an offset.
   */
  rods: { taus: [0.5, 1.6, 0.1], uMax: 6, dead: 0.12 },
};
const SIM_T = 8;
const SIM_DT = 0.005;

export interface StepResponse {
  /** samples of the beam position, setpoint 1, every SAMPLE_EVERY seconds */
  y: number[];
  dt: number;
  overshoot: number;
  /** seconds to stay within 5% of the setpoint (SIM_T if never) */
  settle: number;
  /** integral of absolute error */
  iae: number;
  stable: boolean;
  /** 0..1, how good the response is */
  q: number;
}

const SAMPLES = 160;

function simulate(p: Pid, plant: Plant = 'beam'): Omit<StepResponse, 'q'> {
  const { taus: TAUS, uMax: U_MAX, dead: DEAD } = PLANTS[plant];
  const x = [0, 0, 0];
  let integ = 0, iae = 0, peak = 0, lastOut = 0, prevY = 0, dFilt = 0;
  const y: number[] = [];
  const n = Math.round(SIM_T / SIM_DT);
  const every = Math.round(n / SAMPLES);
  let stable = true;
  const lag = Math.round(DEAD / SIM_DT);
  const seen: number[] = new Array(lag).fill(0);
  for (let k = 0; k < n; k++) {
    // the controller sees where the beam was DEAD seconds ago
    seen.push(x[2]);
    const pos = seen.shift()!;
    const e = 1 - pos;
    // derivative on measurement, low-pass filtered: no kick on the step, no noise blow-up
    const dRaw = -(pos - prevY) / SIM_DT;
    dFilt += (dRaw - dFilt) * Math.min(1, SIM_DT / 0.05);
    prevY = pos;
    let u = p.kp * e + p.ki * integ + p.kd * dFilt;
    const sat = Math.abs(u) > U_MAX;
    if (sat) u = Math.sign(u) * U_MAX;
    // anti-windup: only integrate while the corrector isn't pinned (or the error would unwind it)
    if (!sat || Math.sign(e) !== Math.sign(u)) integ += e * SIM_DT;
    x[0] += ((u - x[0]) / TAUS[0]) * SIM_DT;
    x[1] += ((x[0] - x[1]) / TAUS[1]) * SIM_DT;
    x[2] += ((x[1] - x[2]) / TAUS[2]) * SIM_DT;
    iae += Math.abs(e) * SIM_DT;
    peak = Math.max(peak, x[2]);
    if (Math.abs(1 - x[2]) > 0.05) lastOut = (k + 1) * SIM_DT;
    if (!Number.isFinite(x[2]) || Math.abs(x[2]) > 50) { stable = false; break; }
    if (k % every === 0) y.push(x[2]);
  }
  // still swinging hard at the end: call it unstable
  const tail = y.slice(-20);
  if (stable && tail.length && Math.max(...tail) - Math.min(...tail) > 0.3) stable = false;
  return { y, dt: SIM_T / SAMPLES, overshoot: Math.max(0, peak - 1), settle: lastOut, iae, stable };
}

/** IAE of the untuned loop (P = 1) and of a well-tuned one (found by a grid search over the slider ranges, overshoot ≤ 10%): the scale for q. */
const IAE_SCALE: Record<Plant, [number, number]> = { beam: [4.45, 0.97], rods: [4.58, 0.69] };

const cache = new Map<string, StepResponse>();

export function stepResponse(p: Pid, plant: Plant = 'beam'): StepResponse {
  const key = `${plant}|${p.kp.toFixed(2)}|${p.ki.toFixed(2)}|${p.kd.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = simulate(p, plant);
  const [IAE_POOR, IAE_GOOD] = IAE_SCALE[plant];
  let q = 0;
  if (r.stable) {
    // squared, so the last stretch of tuning still counts
    q = Math.max(0, Math.min(1, (IAE_POOR - r.iae) / (IAE_POOR - IAE_GOOD))) ** 2;
    // a beam that swings far past centre scrapes the beam pipe
    q *= Math.max(0, 1 - Math.max(0, r.overshoot - 0.1) * 2.5);
  }
  const out = { ...r, q };
  if (cache.size > 2000) cache.clear();
  cache.set(key, out);
  return out;
}

export function steeringOpen(s: GameState): boolean {
  return featureOpen(s, 'steering');
}

/** The drift the loop holds the orbit at: 1 (no help) down to 1 − HOLD_BEST. */
export function holdDrift(s: GameState): number {
  return 1 - HOLD_BEST * stepResponse(s.pid).q;
}

/** Luminosity multiplier from how well centred the orbit is. */
export function focusMult(s: GameState): number {
  if (!steeringOpen(s)) return 1;
  const c = 1 - s.orbit;
  return 1 + FOCUS_MAX * c * c;
}

/** Seconds for the loop to pull the orbit from fully off back to its hold point. */
export const PULL_TIME = 20;

/** The orbit drifts out toward the loop's hold point; past it, the loop pulls it back in. */
export function driftOrbit(s: GameState, dt: number): void {
  if (!steeringOpen(s)) return;
  const hold = holdDrift(s);
  if (s.orbit < hold) s.orbit = Math.min(hold, s.orbit + dt / DRIFT_TIME);
  else s.orbit = Math.max(hold, s.orbit - dt / PULL_TIME);
}

/** The player pulls the beam back toward centre by `amount` (0..1 of a full drift). */
export function steer(s: GameState, amount: number): void {
  if (!steeringOpen(s)) return;
  s.orbit = Math.max(0, s.orbit - Math.max(0, amount));
}

export function setPid(s: GameState, p: Partial<Pid>, plant: Plant = 'beam'): void {
  const target = plant === 'rods' ? s.rodPid : s.pid;
  for (const k of ['kp', 'ki', 'kd'] as const) {
    const v = p[k];
    if (v === undefined || !Number.isFinite(v)) continue;
    const [lo, hi] = PID_RANGE[k];
    target[k] = Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100;
  }
}

/** 0..1, how well a loop's gains control a plant. */
export function pidQuality(p: Pid, plant: Plant = 'beam'): number {
  return stepResponse(p, plant).q;
}
