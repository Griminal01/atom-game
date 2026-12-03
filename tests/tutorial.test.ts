import { describe, expect, it } from 'vitest';
import { buyChannel, collapse, placeComponent, tapBunch, upgradeComponent } from '../src/core/actions';
import { step } from '../src/core/auto';
import { channelCost, computeMods, SOURCE_BUILD_COST } from '../src/core/rules';
import { migrate } from '../src/core/save';
import { newGame } from '../src/core/state';
import { tick } from '../src/core/sim';
import { tabOpen, TUT_DONE, tutReactions } from '../src/core/tutorial';

describe('guided start', () => {
  it('a new game produces nothing until you tap', () => {
    const s = newGame(0);
    expect(s.channels.source).toBe(0);
    expect(tick(s, 10).energy).toBe(0);
    expect(tapBunch(s, false).energy).toBeGreaterThan(0);
  });

  it('only pp Fusion is offered at first, and only the Reactor tab opens', () => {
    const s = newGame(0);
    for (let i = 0; i < 4; i++) tapBunch(s, false);
    step(s, 0.1);
    expect(s.tut).toBe(1);
    expect(tutReactions(s)).toEqual(['pp']);
    expect(tabOpen(s, 'reactor')).toBe(true);
    expect(tabOpen(s, 'collider')).toBe(false);
    expect(tabOpen(s, 'lab')).toBe(false);
  });

  it('building the Ion Source starts idle production', () => {
    const s = newGame(0);
    expect(channelCost(s, 'source', computeMods(s))).toBe(SOURCE_BUILD_COST);
    s.energy = SOURCE_BUILD_COST;
    expect(buyChannel(s, 'source', 1)).toBe(1);
    expect(tick(s, 1).energy).toBeGreaterThan(0);
    // the second level follows the normal curve
    expect(channelCost(s, 'source', computeMods(s))).toBeLessThan(SOURCE_BUILD_COST);
  });

  it('walks through every step and opens the tabs in order', () => {
    const s = newGame(0);
    for (let i = 0; i < 4; i++) tapBunch(s, false);
    s.energy = 1e12;
    buyChannel(s, 'pp', 1);
    buyChannel(s, 'pp', 1);
    buyChannel(s, 'source', 1);
    step(s, 0.1);
    buyChannel(s, 'pd', 1);
    step(s, 0.1);
    expect(tabOpen(s, 'collider')).toBe(true);
    upgradeComponent(s, s.slots.findIndex((x) => x?.t === 'dipole'));
    placeComponent(s, s.slots.findIndex((x) => !x), 'detector');
    step(s, 0.1);
    expect(tabOpen(s, 'lab')).toBe(true);
    s.data = 1e6;
    s.research.push('cloud');
    step(s, 0.1);
    expect(s.tut).toBe(TUT_DONE);
  });

  it('old saves skip it, and later runs keep the Ion Source', () => {
    const raw = JSON.parse(JSON.stringify(newGame(0)));
    delete raw.tut;
    expect(migrate(raw).tut).toBe(TUT_DONE);
    const s = newGame(0);
    s.tut = TUT_DONE;
    s.channels.source = 5;
    s.discovered.push('He', 'C', 'N', 'O');
    s.runEnergy = 1e30;
    collapse(s);
    expect(s.channels.source).toBe(1);
  });
});
