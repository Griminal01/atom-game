/** The bunch-crossing beat shared by the renderer (pulses) and input (timing). */
export const BEAT = 0.75; // seconds, 80 bpm

export function beatPhase(nowMs = performance.now()): number {
  return ((nowMs / 1000) % BEAT) / BEAT;
}

/** Distance in ms from the nearest beat. */
export function beatError(nowMs = performance.now()): number {
  const p = beatPhase(nowMs);
  return Math.min(p, 1 - p) * BEAT * 1000;
}
