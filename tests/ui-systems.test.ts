import { describe, expect, it } from 'vitest';
import { adviseBuys } from '../src/core/advisor';
import { fmtEnergy, fmtNum, setNotation } from '../src/core/format';
import { computeMods } from '../src/core/rules';
import { migrate } from '../src/core/save';
import { tick } from '../src/core/sim';
import { newGame } from '../src/core/state';
import { ACHIEVEMENTS, ACH_BONUS } from '../src/data/achievements';

describe('notation', () => {
  it('named style never mixes Qa/Qi with the SI quetta prefix', () => {
    setNotation('std');
    expect(fmtNum(2.5e6)).toBe('2.50M');
    expect(fmtNum(3.49e33)).toBe('3.49e33');
    expect(fmtEnergy(4.2e39)).toBe('4.20e39 eV');
    expect(fmtEnergy(1.5e15)).toBe('1.50 PeV');
  });
  it('scientific and engineering styles', () => {
    setNotation('sci');
    expect(fmtEnergy(1.5e15)).toBe('1.50e15 eV');
    expect(fmtNum(12345)).toBe('1.23e4');
    setNotation('eng');
    expect(fmtEnergy(4.2e40)).toBe('42.0e39 eV');
    expect(fmtNum(999.6e3)).toBe('1.00e6');
    setNotation('std');
  });
});

describe('achievements', () => {
  it('ids are unique', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
  it('are credited by the tick, once, and boost energy', () => {
    const s = newGame();
    s.discovered.push('He');
    const before = computeMods(s).energy;
    const r = tick(s, 1);
    expect(s.achievements).toContain('he');
    expect(r.events.some((e) => e.k === 'achievement' && e.id === 'he')).toBe(true);
    expect(computeMods(s).energy).toBeCloseTo(before * (1 + ACH_BONUS * s.achievements.length));
    const again = tick(s, 1);
    expect(again.events.some((e) => e.k === 'achievement')).toBe(false);
  });
  it('old saves load with none', () => {
    const raw = JSON.parse(JSON.stringify(newGame())) as Record<string, unknown>;
    delete raw.achievements;
    expect(migrate(raw).achievements).toEqual([]);
  });
});

describe('settings migration', () => {
  it('older saves gain reduce-motion on auto and keep their other choices', () => {
    const raw = JSON.parse(JSON.stringify(newGame())) as { settings: Record<string, unknown> };
    delete raw.settings.reduceMotion;
    raw.settings.sound = false;
    const s = migrate(raw as unknown as Record<string, unknown>);
    expect(s.settings.reduceMotion).toBe('auto');
    expect(s.settings.sound).toBe(false);
  });
});

describe('buy advisor', () => {
  it('finds a best buy once the beam runs, and leaves the state untouched', () => {
    const s = newGame();
    s.channels.source = 5;
    s.channels.pd = 1;
    s.energy = 1e9;
    const snap = JSON.stringify(s);
    const a = adviseBuys(s);
    expect(a.best).toBeDefined();
    expect(a.per[a.best!]!.gain).toBeGreaterThan(0);
    expect(JSON.stringify(s)).toBe(snap);
  });
});
