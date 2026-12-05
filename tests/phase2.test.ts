import { describe, expect, it } from 'vitest';
import { buyPerk } from '../src/core/actions';
import { CHANDRA, coreAtoms, channelUnlocked, colliderStats, computeMods, coreBonus, nextDiscovery, photoShare, placeCost } from '../src/core/rules';
import { migrate } from '../src/core/save';
import { newGame } from '../src/core/state';
import { fairShare, tick } from '../src/core/sim';
import { CHANNELS } from '../src/data/channels';
import { RINGS } from '../src/data/components';
import { ISOTOPES } from '../src/data/isotopes';

describe('stellar burning', () => {
  it('every channel input and output is a known isotope', () => {
    for (const c of CHANNELS) for (const k of [...Object.keys(c.inputs), ...Object.keys(c.outputs)]) expect(ISOTOPES).toHaveProperty(k);
  });

  it('carbon burning needs the Massive Star perk', () => {
    const s = newGame(0);
    s.discovered.push('He', 'C', 'N', 'O');
    expect(channelUnlocked(s, 'cc', computeMods(s))).toBe(false);
    s.stardust = 100;
    buyPerk(s, 'core');
    expect(buyPerk(s, 'massive')).toBe(true);
    expect(channelUnlocked(s, 'cc', computeMods(s))).toBe(true);
    expect(nextDiscovery(s)?.sym).toBe('Ne');
  });

  it('nickel-56 decays to cobalt then iron, releasing energy', () => {
    const s = newGame(0);
    s.stocks.ni56 = 1000;
    let e = 0;
    for (let i = 0; i < 4000; i++) e += tick(s, 1, { offline: true }).decay;
    expect(s.stocks.ni56).toBeLessThan(1);
    // a little iron may be shattered back into 13 ⁴He each by photodisintegration
    expect(s.stocks.fe56 + s.stocks.he4 / 13).toBeGreaterThan(990);
    expect(s.made.Co).toBeGreaterThan(990);
    expect(e).toBeGreaterThan(0);
  });
});

describe('the Synchrotron', () => {
  it('opens on neon and multiplies the beam', () => {
    const s = newGame(0);
    expect(s.slots.length).toBe(RINGS[0].n + RINGS[1].n);
    const m = computeMods(s);
    const before = colliderStats(s, m).beam;
    s.slots[12 + 4] = { t: 'dipole', l: 10, q: 0 };
    s.slots[12 + 8] = { t: 'rf', l: 10, q: 0 };
    expect(colliderStats(s, m).beam).toBe(before); // not built yet
    s.rings = 2;
    expect(colliderStats(s, m).beam).toBeGreaterThan(before * 1.5);
    expect(placeCost(s, 'dipole', m, 1)).toBeGreaterThan(placeCost(s, 'dipole', m, 0) * 1e8);
  });

  it('old saves that found neon get the Synchrotron', () => {
    const raw = JSON.parse(JSON.stringify(newGame(0)));
    raw.discovered = ['H', 'He', 'C', 'N', 'O', 'Ne'];
    delete raw.rings;
    expect(migrate(raw).rings).toBe(2);
  });
});

describe('the Iron Wall', () => {
  it('a heavier core eats more output and pays more Stardust', () => {
    const s = newGame(0);
    const m = computeMods(s);
    expect(photoShare(s, m)).toBe(0);
    s.stocks.fe56 = coreAtoms(CHANDRA * 0.5);
    const half = photoShare(s, m);
    s.stocks.fe56 = coreAtoms(CHANDRA);
    expect(photoShare(s, m)).toBeGreaterThan(half);
    expect(coreBonus(s)).toBeCloseTo(3);
  });

  it('photodisintegration costs energy and turns iron back into helium', () => {
    const s = newGame(0);
    s.channels.source = 10;
    s.stocks.fe56 = coreAtoms(CHANDRA);
    const he = s.stocks.he4;
    const r = tick(s, 1);
    expect(r.photo).toBeGreaterThan(0);
    expect(s.stocks.he4).toBeGreaterThan(he);
  });
});

describe('scientists and the southern sky', () => {
  it('scientists join only once their element is found', async () => {
    const { recruitScientist } = await import('../src/core/actions');
    const s = newGame(0);
    s.quarks = 500;
    expect(recruitScientist(s, 'burbidge')).toBe(false);
    s.discovered.push('Mg');
    expect(recruitScientist(s, 'burbidge')).toBe(false); // the Collaboration is on the Star Ladder
    s.collapses = 2;
    expect(recruitScientist(s, 'burbidge')).toBe(true);
    expect(recruitScientist({ ...newGame(0), quarks: 50 }, 'bethe')).toBe(true); // founders need nothing
  });

  it('southern stars hang off Eta Carinae and change the Iron Wall', () => {
    const s = newGame(0);
    s.stardust = 1e6;
    expect(buyPerk(s, 'wd')).toBe(false);
    buyPerk(s, 'core');
    buyPerk(s, 'massive');
    const before = computeMods(s);
    expect(buyPerk(s, 'wd')).toBe(true);
    expect(computeMods(s).photo).toBeLessThan(before.photo);
    expect(buyPerk(s, 'heart')).toBe(true);
    s.stocks.fe56 = coreAtoms(CHANDRA);
    expect(coreBonus(s)).toBeCloseTo(4);
  });
});

describe('max-min sharing', () => {
  it('meets small demands in full and splits the rest evenly', () => {
    const wants = new Map([[0, 1], [1, 100], [2, 100]]);
    expect(fairShare(wants, 51, 0)).toBe(1);
    expect(fairShare(wants, 51, 1)).toBe(25);
    expect(fairShare(wants, 500, 2)).toBe(100);
    expect(fairShare(wants, 0, 0)).toBe(0);
  });
});
