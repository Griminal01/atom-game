/**
 * Control-room automation, unlocked through the Automation research branch.
 * `step` is the sim tick plus automation; live play, offline catch-up and the
 * balance bot all go through it so they behave the same.
 */
import { CHANNELS } from '../data/channels';
import { buyChannel, buyResearch, resolveHoyle, upgradeComponent } from './actions';
import type { Mods } from './mods';
import { channelCost, channelUnlocked, colliderStats, computeMods, researchFrontier, upgradeCost } from './rules';
import { tick, type TickOpts, type TickResult } from './sim';
import type { GameState } from './state';
import { advanceTutorial } from './tutorial';
import { rebuildStep } from './engineer';
import { buyByAdvice, cachedAdvice } from './advisor';

/** Seconds between automation passes. */
export const AUTO_EVERY = 1;
/** Auto-buy keeps this share of energy in reserve for the player. */
export const AUTO_RESERVE = 0.7;
/** Interlock Logic never pushes heat above this ratio with a non-cryo upgrade. */
export const AUTO_HEAT_LIMIT = 0.95;

export interface AutoReport { bought: number; upgraded: number; researched: string[]; hoyle: boolean; placed: number; rebuilt?: boolean }

export function step(s: GameState, dt: number, opts: TickOpts = {}): TickResult & { auto?: AutoReport } {
  const m = computeMods(s);
  let hoyle = false;
  // a Hoyle window about to lapse unanswered: the lock-in catches it
  if (m.autoHoyle && s.hoylePending && s.time + dt >= s.hoylePending) {
    resolveHoyle(s, 'good');
    hoyle = true;
  }
  const res: TickResult & { auto?: AutoReport } = tick(s, dt, opts);
  advanceTutorial(s);
  if (s.time >= s.autoAt) {
    s.autoAt = s.time + AUTO_EVERY;
    const rep = automate(s, computeMods(s), !!opts.offline);
    rep.hoyle = hoyle;
    if (rep.bought || rep.upgraded || rep.researched.length || hoyle || rep.placed || rep.rebuilt) res.auto = rep;
  } else if (hoyle) {
    res.auto = { bought: 0, upgraded: 0, researched: [], hoyle, placed: 0 };
  }
  return res;
}

/**
 * Spend only the share above the reserve, levelling built reactions evenly: lowest level first,
 * so cheap early reactions don't soak up everything. The PLC Sequencer's auto-buy, and what the
 * balance bot does by hand before it owns one. Returns levels bought.
 */
export function levelReactions(s: GameState, m: Mods, reserve = AUTO_RESERVE, max = 40): number {
  let n = 0;
  for (let k = 0; k < max; k++) {
    const budget = s.energy * (1 - reserve);
    let best: { id: (typeof CHANNELS)[number]['id']; lvl: number; cost: number } | null = null;
    for (const c of CHANNELS) {
      if (!channelUnlocked(s, c.id, m) || s.channels[c.id] === 0) continue; // building a new reaction is the player's call
      const cost = channelCost(s, c.id, m);
      const lvl = s.channels[c.id];
      if (cost <= budget && (!best || lvl < best.lvl || (lvl === best.lvl && cost < best.cost))) best = { id: c.id, lvl, cost };
    }
    if (!best || !buyChannel(s, best.id, 1)) break;
    n++;
  }
  return n;
}

/** Sim seconds Ulam's auto-buy trusts its advice for: live, and while catching up offline. */
export const ADVICE_AGE = 15;
export const ADVICE_AGE_OFFLINE = 900;

export function automate(s: GameState, m: Mods, offline = false): AutoReport {
  const rep: AutoReport = { bought: 0, upgraded: 0, researched: [], hoyle: false, placed: 0 };
  // John Adams places the blueprint first: a part placed is worth more than a level bought
  if (s.rebuild) {
    rep.placed = rebuildStep(s, m);
    if (!s.rebuild) rep.rebuilt = true;
  }
  if (m.autoResearch && s.settings.autoResearch) {
    for (let k = 0; k < 10; k++) {
      const next = researchFrontier(s).find((r) => r.cost <= s.data);
      if (!next || !buyResearch(s, next.id)) break;
      rep.researched.push(next.id);
    }
  }
  if (m.autoBuy && s.settings.autoBuy) {
    // Stanisław Ulam (Lv 3+) buys by measured payback instead of lowest level first
    rep.bought += m.advisor >= 3
      ? buyByAdvice(s, cachedAdvice(s, offline ? ADVICE_AGE_OFFLINE : ADVICE_AGE), m.advisor >= 4 ? s.settings.advisorAim : 'energy', m.advisor < 5, AUTO_RESERVE, 40)
      : levelReactions(s, m);
  }
  if (m.autoUpgrade && s.settings.autoUpgrade) {
    for (let k = 0; k < 12; k++) {
      const budget = s.energy * (1 - AUTO_RESERVE);
      const c = colliderStats(s, m);
      let best = -1, bestCost = Infinity;
      s.slots.forEach((sl, i) => {
        if (!sl) return;
        const cost = upgradeCost(s, i, m);
        if (cost > budget || cost >= bestCost) return;
        if (sl.t !== 'cryo') {
          // would this push the ring over the heat limit?
          sl.l++;
          const after = colliderStats(s, m).ratio;
          sl.l--;
          if (after > AUTO_HEAT_LIMIT && after > c.ratio) return;
        }
        best = i; bestCost = cost;
      });
      if (best < 0 || !upgradeComponent(s, best)) break;
      rep.upgraded++;
    }
  }
  return rep;
}
