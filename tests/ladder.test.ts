import { describe, expect, it } from 'vitest';
import { collapse, recruitScientist } from '../src/core/actions';
import { labsOpen } from '../src/core/experiments';
import { researchAvailable } from '../src/core/rules';
import { deserialize, serialize } from '../src/core/save';
import { newGame, type GameState } from '../src/core/state';
import {
  DRIFT_TIME, FOCUS_MAX, driftOrbit, focusMult, holdDrift, setPid, steer, steeringOpen, stepResponse,
} from '../src/core/steering';
import { tick } from '../src/core/sim';
import { LADDER, featureOpen, nextRung, rungsAt } from '../src/data/ladder';
import { STARS, defaultStar } from '../src/data/stars';

/** A state that can collapse right now. */
function ready(collapses = 0): GameState {
  const s = newGame(0);
  s.discovered.push('He', 'C', 'N', 'O');
  s.runEnergy = 1e30;
  s.collapses = collapses;
  return s;
}

describe('star classes', () => {
  it('each collapse ignites the next class, then cycles', () => {
    const s = ready();
    expect(s.star).toBe('G');
    const seen = [s.star];
    for (let k = 0; k < STARS.length; k++) {
      s.runEnergy = 1e30;
      collapse(s);
      seen.push(s.star);
    }
    expect(seen.slice(0, STARS.length)).toEqual(STARS.map((x) => x.id));
    expect(seen[STARS.length]).toBe(STARS[0].id);
  });

  it('a pick is ignored until every class has burned, then honoured', () => {
    const s = ready(1);
    collapse(s, 'LBV');
    expect(s.star).toBe(defaultStar(2));
    const t = ready(STARS.length - 1);
    collapse(t, 'M');
    expect(t.star).toBe('M');
    const u = ready(STARS.length - 1);
    collapse(u, 'nope');
    expect(u.star).toBe(defaultStar(STARS.length));
  });

  it('old saves get the star their collapse count implies', () => {
    const s = ready(3);
    const raw = JSON.parse(JSON.stringify(s));
    delete raw.star;
    delete raw.orbit;
    delete raw.pid;
    const back = deserialize(serialize(raw as GameState))!;
    expect(back.star).toBe(defaultStar(3));
    expect(back.orbit).toBe(0);
    expect(back.pid).toEqual({ kp: 1, ki: 0, kd: 0 });
  });
});

describe('the Star Ladder', () => {
  it('every collapse up to the last rung brings something', () => {
    const last = Math.max(...LADDER.map((r) => r.at));
    for (let n = 1; n <= 5; n++) expect(rungsAt(newGame(0), n).length).toBeGreaterThan(0);
    expect(nextRung(ready(last))).toBeUndefined();
  });

  it('features open with collapses', () => {
    const s = newGame(0);
    s.discovered.push('He', 'C', 'N', 'O', 'Ne', 'Mg');
    s.quarks = 500;
    s.research = ['logbook'];
    expect(researchAvailable(s, 'plc')).toBe(false);
    expect(recruitScientist(s, 'eddington')).toBe(false);
    expect(recruitScientist(s, 'bethe')).toBe(true); // a founder
    expect(steeringOpen(s)).toBe(false);
    expect(labsOpen(s)).toBe(false);
    s.collapses = 1;
    expect(researchAvailable(s, 'plc')).toBe(true);
    s.collapses = 2;
    expect(recruitScientist(s, 'eddington')).toBe(true);
    s.collapses = 3;
    expect(steeringOpen(s)).toBe(true);
    s.collapses = 5;
    expect(labsOpen(s)).toBe(true);
  });

  it('never takes away a feature an older save already used', () => {
    const s = newGame(0);
    s.scientists = { payne: 2 };
    s.research = ['logbook', 'plc'];
    s.papers = 3;
    s.expDone = { frozen: 600 };
    for (const f of ['scientists', 'automation', 'refine', 'experiments'] as const) expect(featureOpen(s, f)).toBe(true);
    expect(featureOpen(s, 'steering')).toBe(false);
  });
});

describe('beam steering', () => {
  it('the step response is deterministic and rewards real tuning', () => {
    const a = stepResponse({ kp: 2.5, ki: 1, kd: 1 });
    const b = stepResponse({ kp: 2.5, ki: 1, kd: 1 });
    expect(a).toBe(b);
    expect(stepResponse({ kp: 1, ki: 0, kd: 0 }).q).toBeLessThan(0.05);
    expect(a.q).toBeGreaterThan(0.9);
    expect(a.overshoot).toBeLessThan(0.1);
    const greedy = stepResponse({ kp: 10, ki: 5, kd: 0 });
    expect(greedy.q).toBeLessThan(0.1);
  });

  it('drifts to the hold point, a drag pulls it back, and focus pays', () => {
    const s = ready(3);
    expect(holdDrift(s)).toBeCloseTo(1, 2);
    driftOrbit(s, DRIFT_TIME / 2);
    expect(s.orbit).toBeCloseTo(0.5);
    driftOrbit(s, DRIFT_TIME * 2);
    expect(s.orbit).toBeCloseTo(holdDrift(s));
    expect(focusMult(s)).toBeCloseTo(1, 2);
    steer(s, 2);
    expect(s.orbit).toBe(0);
    expect(focusMult(s)).toBeCloseTo(1 + FOCUS_MAX);
    setPid(s, { kp: 2.75, ki: 1.1, kd: 1 });
    driftOrbit(s, DRIFT_TIME * 2);
    expect(s.orbit).toBeLessThan(0.15);
  });

  it('is off before its rung, and gains are clamped', () => {
    const s = ready(0);
    driftOrbit(s, 1000);
    expect(s.orbit).toBe(0);
    expect(focusMult(s)).toBe(1);
    setPid(s, { kp: 99, ki: -3, kd: Number.NaN });
    expect(s.pid).toEqual({ kp: 10, ki: 0, kd: 0 });
  });

  it('holds offline as well as online', () => {
    const s = ready(3);
    setPid(s, { kp: 2.5, ki: 0.9, kd: 0.8 });
    for (let k = 0; k < 60; k++) tick(s, 10, { offline: true });
    expect(s.orbit).toBeCloseTo(holdDrift(s));
    expect(s.orbit).toBeLessThan(0.25);
  });
});
