/**
 * Phase 4: the Supernova, the second prestige layer. A massive star whose iron core reaches the
 * Chandrasekhar limit can explode instead of just collapsing. It resets everything a Stellar
 * Collapse does, plus Stardust and the constellation, and pays Remnant Mass, leaves a remnant
 * (neutron star or black hole, decided by the star's class) and starts a Neutron Flood.
 */
import { PERKS } from '../data/perks';
import { REMNANT_OF, RPERK_BY_ID, RPERKS, type Remnant, type RemnantKind } from '../data/remnants';
import { collapse } from './actions';
import { CHANDRA, canCollapse, computeMods, coreMass, stardustGain } from './rules';
import { FLOOD_ATOMS } from './rprocess';
import { rand, type GameState } from './state';

/** Element that must be found before any star can go supernova (the end of Phase 3). */
export const NOVA_REQUIRES = 'Po';
/** Stardust (earned since the last supernova) that makes one Remnant Mass, and the curve. */
export const SN_BASE = 1e6;
export const SN_EXP = 0.35;
/** A supernova throws out a share of its core as fresh iron-group seeds. */
export const NOVA_SEED_SHARE = 1;

export function remnantOf(star: string): RemnantKind | null {
  return REMNANT_OF[star] ?? null;
}

/** Remnant Mass a supernova now would pay. */
export function remnantGain(s: GameState, m = computeMods(s)): number {
  const dust = s.dustSinceNova + stardustGain(s, m);
  if (dust <= 0) return 0;
  return Math.floor(Math.pow(dust / SN_BASE, SN_EXP) * m.remnant);
}

export type NovaBlock = 'lab' | 'po' | 'star' | 'core' | 'run' | 'flood' | null;

/** Why a supernova isn't possible right now (null = it is). */
export function novaBlock(s: GameState): NovaBlock {
  if (s.lab) return 'lab';
  if (!s.discovered.includes(NOVA_REQUIRES)) return 'po';
  if (s.flood) return 'flood';
  if (!remnantOf(s.star)) return 'star';
  if (coreMass(s) < CHANDRA) return 'core';
  if (!canCollapse(s) || remnantGain(s) < 1) return 'run';
  return null;
}

export function canSupernova(s: GameState): boolean {
  return novaBlock(s) === null;
}

/** Unlock perks (max level 1) open whole eras: a supernova keeps them. */
export const KEPT_PERKS = PERKS.filter((p) => p.max === 1).map((p) => p.id);

function remnantMass(s: GameState, k: RemnantKind): number {
  const r = rand(s);
  // neutron stars 1.3–2.1 Suns; stellar black holes mostly 5–20
  return k === 'ns' ? Math.round((1.3 + 0.8 * r) * 100) / 100 : Math.round((5 + 15 * r * r) * 10) / 10;
}

export interface NovaResult {
  gain: number;
  remnant: Remnant;
  dust: number;
}

/**
 * Go supernova. The run collapses as usual (paying its Stardust), then the second layer resets:
 * Stardust and the constellation go, Remnant Mass and a remnant come, and the flood begins.
 */
export function supernova(s: GameState, nextStar?: string): NovaResult | null {
  if (!canSupernova(s)) return null;
  const m = computeMods(s);
  const gain = remnantGain(s, m);
  const k = remnantOf(s.star)!;
  const star = s.star;
  const core = Math.max(0, s.stocks.fe56 + s.stocks.co56 + s.stocks.ni56);
  const dust = collapse(s, nextStar);
  // the explosion's own nickel-56, decayed to iron, enriches the gas the next stars form from
  s.metal += core * NOVA_SEED_SHARE * m.novaSeeds;
  s.stardust = Math.floor(s.stardust * m.keepDust);
  const perks: Record<string, number> = {};
  for (const id of KEPT_PERKS) if (s.perks[id]) perks[id] = s.perks[id];
  s.perks = perks;
  s.dustSinceNova = 0;
  s.supernovae += 1;
  s.remnantMass += gain;
  s.totalRemnantMass += gain;
  const remnant: Remnant = { k, m: remnantMass(s, k), star, n: s.supernovae };
  s.remnants.push(remnant);
  const m2 = computeMods(s);
  s.energy = m2.startEnergy; // the constellation's Ember Start went with it
  s.flood = { k, on: false, t: 0, atoms: FLOOD_ATOMS * Math.sqrt(1 + gain) * m2.floodYield, dust };
  return { gain, remnant, dust };
}

// ---------- the Remnant tree ----------

export function remnantCount(s: GameState, k: RemnantKind): number {
  return s.remnants.filter((r) => r.k === k).length;
}

/** Whether a Remnant perk's tier is open: Pulsar tiers by neutron stars, Accretion by black holes. */
export function rperkOpen(s: GameState, id: string): boolean {
  const p = RPERK_BY_ID[id];
  if (!p) return false;
  if (p.branch === 'trunk') return s.supernovae > 0;
  return remnantCount(s, p.branch === 'pulsar' ? 'ns' : 'bh') >= p.tier;
}

export function buyRPerk(s: GameState, id: string): boolean {
  const p = RPERK_BY_ID[id];
  const l = s.rperks[id] ?? 0;
  if (!p || l >= p.max || s.lab || !rperkOpen(s, id)) return false;
  const cost = p.cost(l);
  if (s.remnantMass < cost) return false;
  s.remnantMass -= cost;
  s.rperks[id] = l + 1;
  return true;
}

export { RPERKS };
