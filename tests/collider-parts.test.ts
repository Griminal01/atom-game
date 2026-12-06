import { describe, expect, it } from 'vitest';
import { placeComponent, sellComponent, upgradeComponent } from '../src/core/actions';
import { computeMods, placeCost, sellValue, upgradeCost, upgradeMaxAffordable } from '../src/core/rules';
import { newGame } from '../src/core/state';

function withDipole() {
  const s = newGame(0);
  s.energy = 1e30;
  const slot = s.slots.findIndex((x) => !x);
  expect(placeComponent(s, slot, 'dipole')).toBe(true);
  return { s, slot };
}

describe('collider parts: bulk upgrades', () => {
  it('×10 costs exactly what ten single upgrades cost', () => {
    const { s, slot } = withDipole();
    const bulk = upgradeCost(s, slot, computeMods(s), 10);
    const a = structuredClone(s);
    let paid = 0;
    for (let k = 0; k < 10; k++) { paid += upgradeCost(a, slot); upgradeComponent(a, slot); }
    expect(bulk).toBeCloseTo(paid, -Math.floor(Math.log10(paid)) + 8);
    const l0 = s.slots[slot]!.l;
    expect(upgradeComponent(s, slot, 10)).toBe(10);
    expect(s.slots[slot]!.l).toBe(l0 + 10);
  });

  it('MAX buys every level the energy pays for and no more', () => {
    const { s, slot } = withDipole();
    s.energy = upgradeCost(s, slot, computeMods(s), 7) * 1.0001;
    expect(upgradeMaxAffordable(s, slot)).toBe(7);
    expect(upgradeComponent(s, slot, 0)).toBe(7);
    expect(s.energy).toBeGreaterThanOrEqual(0);
    expect(upgradeComponent(s, slot, 0)).toBe(0);
  });

  it('refuses a bulk upgrade it cannot afford, spending nothing', () => {
    const { s, slot } = withDipole();
    s.energy = upgradeCost(s, slot, computeMods(s), 10) * 0.99;
    const e = s.energy, l = s.slots[slot]!.l;
    expect(upgradeComponent(s, slot, 10)).toBe(0);
    expect(s.energy).toBe(e);
    expect(s.slots[slot]!.l).toBe(l);
  });
});

describe('collider parts: selling', () => {
  it('refunds half of placing plus upgrades, and empties the slot', () => {
    const { s, slot } = withDipole();
    const place = placeCost(s, 'dipole') / 12; // the price paid was one step down the growth curve
    let ups = 0;
    for (let k = 0; k < 5; k++) { ups += upgradeCost(s, slot); upgradeComponent(s, slot); }
    const v = sellValue(s, slot);
    expect(v / (0.5 * (place + ups))).toBeCloseTo(1, 6);
    const e = s.energy;
    expect(sellComponent(s, slot)).toBeCloseTo(v);
    expect(s.energy).toBeCloseTo(e + v);
    expect(s.slots[slot]).toBeNull();
  });

  it('can never be farmed: selling then buying back always loses energy', () => {
    const { s, slot } = withDipole();
    for (let k = 0; k < 20; k++) upgradeComponent(s, slot);
    const v = sellValue(s, slot);
    sellComponent(s, slot);
    let rebuild = placeCost(s, 'dipole');
    placeComponent(s, slot, 'dipole');
    for (let k = 0; k < 20; k++) { rebuild += upgradeCost(s, slot); upgradeComponent(s, slot); }
    expect(rebuild).toBeCloseTo(2 * v, -Math.floor(Math.log10(v)) + 6); // exactly double: the refund is half
  });

  it('a quenched magnet has to be vented before it can be sold', () => {
    const { s, slot } = withDipole();
    s.slots[slot]!.q = s.time + 30;
    expect(sellComponent(s, slot)).toBe(0);
    expect(s.slots[slot]).not.toBeNull();
  });

  it('an empty slot sells for nothing', () => {
    const s = newGame(0);
    const slot = s.slots.findIndex((x) => !x);
    expect(sellComponent(s, slot)).toBe(0);
  });
});
