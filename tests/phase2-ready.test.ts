import { describe, expect, it } from 'vitest';
import { canCollapse, COLLAPSE_REQUIRES } from '../src/core/rules';
import { deserialize, migrate, serialize } from '../src/core/save';
import { newGame } from '../src/core/state';
import { CHANNELS, ERAS } from '../src/data/channels';
import { RING_SLOTS } from '../src/data/components';
import { ELEMENT_BY_SYM } from '../src/data/elements';

describe('save migration', () => {
  it('pads a shorter ring with empty slots and keeps built ones', () => {
    const s = newGame(0);
    const raw = JSON.parse(JSON.stringify(s));
    raw.slots = raw.slots.slice(0, 6);
    const m = migrate(raw);
    expect(m.slots.length).toBe(RING_SLOTS);
    expect(m.slots[3]).toEqual(s.slots[3]);
    expect(m.slots.slice(6).every((x) => x === null)).toBe(true);
  });

  it('fills fields missing from an old save with defaults', () => {
    const m = migrate({ energy: 123, discovered: ['H', 'He'] } as never);
    expect(m.energy).toBe(123);
    expect(m.discovered).toEqual(['H', 'He']);
    expect(m.channels.pp).toBe(1);
    expect(m.settings.quality).toBe('high');
    expect(m.slots.length).toBe(RING_SLOTS);
  });

  it('rejects garbage instead of loading a broken state', () => {
    expect(deserialize('not a save')).toBeNull();
    expect(deserialize(serialize(newGame(0)))?.discovered).toEqual(['H']);
  });
});

describe('data is ready to grow', () => {
  it('every channel belongs to a known era', () => {
    const ids = new Set(ERAS.map((e) => e.id));
    for (const c of CHANNELS) expect(ids.has(c.era), c.id).toBe(true);
  });

  it('collapse requirement is a real element and gates collapse', () => {
    expect(ELEMENT_BY_SYM[COLLAPSE_REQUIRES]).toBeDefined();
    const s = newGame(0);
    s.runEnergy = 1e30;
    expect(canCollapse(s)).toBe(false);
    s.discovered.push(COLLAPSE_REQUIRES);
    expect(canCollapse(s)).toBe(true);
  });
});
