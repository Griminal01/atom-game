import { describe, expect, it } from 'vitest';
import { simulate } from '../tools/bot';

// Plan targets (idle play): He ~5 min, C ~25 min, O ~1.5 h, first Collapse ~2 h.
// Bands are wide on purpose: this guards against balance regressions, not exact times.
describe('pacing (idle bot)', () => {
  it('hits the vertical-slice milestones', () => {
    const r = simulate({ hours: 2.85, collapseAfter: 2 * 3600 }); // long enough to see the 45-minute band below
    const min = 60;
    expect(r.found.He).toBeGreaterThan(1.5 * min);
    expect(r.found.He).toBeLessThan(8 * min);
    expect(r.found.C).toBeGreaterThan(15 * min);
    expect(r.found.C).toBeLessThan(45 * min);
    expect(r.found.N).toBeLessThan(70 * min);
    expect(r.found.O).toBeGreaterThan(60 * min);
    expect(r.found.O).toBeLessThan(140 * min);
    expect(r.collapse).not.toBeNull();
    expect(r.collapse!.gain).toBeGreaterThanOrEqual(10);
    // the second run should reach the spallation elements well within an hour
    expect(r.found.Li - r.collapse!.t).toBeLessThan(45 * min);
  }, 300_000);
});
