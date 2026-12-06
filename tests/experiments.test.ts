import { describe, expect, it } from 'vitest';
import { step } from '../src/core/auto';
import { buyPerk, collapse, publishPaper } from '../src/core/actions';
import { DAILY_LIMIT, DAILY_QUARKS, dailyMods, endLab, labStatus, startDaily, startExperiment } from '../src/core/experiments';
import { canCollapse, computeMods } from '../src/core/rules';
import { deserialize, serialize } from '../src/core/save';
import { newGame, type GameState } from '../src/core/state';

function veteran(): GameState {
  const s = newGame(0);
  s.discovered.push('He', 'C', 'N', 'O');
  s.collapses = 5; // experiments open on the Star Ladder
  s.channels.source = 3;
  s.channels.pp = 20;
  s.energy = 1e9;
  s.runEnergy = 5e21;
  return s;
}

describe('experiments', () => {
  it('need a collapse and the required element', () => {
    const s = newGame(0);
    expect(startExperiment(s, 'hand')).toBeNull();
    const v = veteran();
    expect(startExperiment(v, 'odd')).toBeNull(); // needs Al
    expect(startExperiment(v, 'cold')).not.toBeNull();
  });

  it('run a fresh sandbox while the main run is kept', () => {
    const main = veteran();
    const lab = startExperiment(main, 'cold')!;
    expect(lab.runEnergy).toBe(0);
    expect(lab.channels.pp).toBe(1);
    expect(lab.lab!.main.channels.pp).toBe(20);
    expect(computeMods(lab).barrier).toBeCloseTo(computeMods(main).barrier * 1.4);
    // no prestige or permanent spending inside
    expect(canCollapse(lab)).toBe(false);
    lab.stardust = 100;
    expect(buyPerk(lab, 'core')).toBe(false);
    lab.data = 1e9;
    expect(publishPaper(lab)).toBeNull();
  });

  it('winning grants a permanent reward and returns the main run', () => {
    const main = veteran();
    const lab = startExperiment(main, 'cold')!;
    lab.runEnergy = 2e21;
    lab.time = 600;
    lab.discovered.push('Li');
    lab.quarks += 7;
    expect(labStatus(lab)).toBe('won');
    const out = endLab(lab)!;
    expect(out.result.first).toBe(true);
    expect(out.main.lab).toBeFalsy();
    expect(out.main.channels.pp).toBe(20);
    expect(out.main.expDone.cold).toBe(600);
    expect(out.main.discovered).toContain('Li');
    expect(out.main.quarks).toBe(main.quarks);
    expect(computeMods(out.main).barrier).toBeLessThan(computeMods(veteran()).barrier);
  });

  it('keeps Hot Cell seals made inside the experiment', () => {
    const main = veteran();
    main.hot = { Tc99: 5 };
    const lab = startExperiment(main, 'cold')!;
    lab.hot = { Tc99: 9, Pm147: 3 };
    const out = endLab(lab)!;
    expect(out.main.hot.Tc99).toBe(9);
    expect(out.main.hot.Pm147).toBe(3);
  });

  it('a timed experiment fails when the clock runs out', () => {
    const lab = startExperiment(veteran(), 'sprint')!;
    lab.time = 40 * 60 + 1;
    expect(labStatus(lab)).toBe('failed');
    expect(endLab(lab)!.main.expDone.sprint).toBeUndefined();
  });

  it('survives a save round trip', () => {
    const lab = startExperiment(veteran(), 'warm')!;
    const back = deserialize(serialize(lab))!;
    expect(back.lab!.kind).toBe('exp');
    expect(back.lab!.main.channels.pp).toBe(20);
  });

  it('the main star keeps burning offline behind an experiment', () => {
    const lab = startExperiment(veteran(), 'warm')!;
    const e0 = lab.lab!.main.energy;
    for (let i = 0; i < 50; i++) step(lab.lab!.main, 0.1);
    expect(lab.lab!.main.energy).toBeGreaterThan(e0);
  });
});

describe('daily experiment', () => {
  it('is seeded by the date', () => {
    expect(dailyMods(20000)).toEqual(dailyMods(20000));
    const seen = new Set(Array.from({ length: 30 }, (_, i) => dailyMods(20000 + i).map((d) => d.id).join()));
    expect(seen.size).toBeGreaterThan(5);
  });

  it('scores energy made in the window and tracks a personal best', () => {
    const main = veteran();
    const now = 20000 * 86_400_000 + 5000;
    const q0 = main.quarks;
    let lab = startDaily(main, now)!;
    lab.time = DAILY_LIMIT;
    lab.runEnergy = 1e12;
    expect(labStatus(lab)).toBe('done');
    let out = endLab(lab, now)!;
    expect(out.result.pb).toBe(true);
    expect(out.main.daily.best).toBe(1e12);
    expect(out.main.quarks).toBe(q0 + DAILY_QUARKS);
    // same day, better score: PB bonus but no second daily reward
    lab = startDaily(out.main, now)!;
    lab.time = DAILY_LIMIT;
    lab.runEnergy = 1e13;
    out = endLab(lab, now)!;
    expect(out.main.daily.best).toBe(1e13);
    expect(out.main.daily.history).toHaveLength(1);
    expect(out.result.quarks).toBe(5);
  });

  it('leaving early scores nothing', () => {
    const lab = startDaily(veteran())!;
    lab.runEnergy = 1e30;
    const out = endLab(lab)!;
    expect(out.result.status).toBe('left');
    expect(out.main.daily.best).toBe(0);
  });
});

it('collapse is unaffected outside experiments', () => {
  const s = veteran();
  expect(collapse(s)).toBeGreaterThan(0);
});
