import type { Mods } from '../core/mods';
import { CHANNELS } from './channels';
import { ISOTOPES } from './isotopes';

const BURNING = CHANNELS.filter((c) => ['carbon', 'neon', 'oxygen', 'silicon'].includes(c.era));
/** odd-Z side branches: their main product has an odd proton number */
const ODD = CHANNELS.filter((c) => c.id === 'nalpha' || (BURNING.includes(c) && Object.keys(c.outputs).some((k) => ISOTOPES[k as keyof typeof ISOTOPES].z % 2 === 1))).map((c) => c.id);
const EVEN = BURNING.map((c) => c.id).filter((id) => !ODD.includes(id));

/** Stars below this line belong to the southern sky, reached through Eta Carinae. */
export const SOUTH_Y = 0.55;

export interface PerkDef {
  id: string;
  name: string;
  star: string; // real star name for the constellation node
  desc: (lvl: number) => string;
  max: number;
  cost: (lvl: number) => number; // stardust cost for next level
  x: number; // 0..1 constellation position
  y: number;
  links: string[];
  apply: (m: Mods, lvl: number) => void;
}

export const PERKS: PerkDef[] = [
  { id: 'core', name: 'Core Pressure', star: 'Sirius', x: 0.5, y: 0.25, links: [], max: 25,
    cost: (l) => Math.ceil(2 * Math.pow(1.5, l)),
    desc: (l) => `All reactions ×${Math.pow(1.2, l).toFixed(2)} → ×${Math.pow(1.2, l + 1).toFixed(2)}`,
    apply: (m, l) => { m.allRate *= Math.pow(1.2, l); } },
  { id: 'wind', name: 'Stellar Wind', star: 'Rigel', x: 0.22, y: 0.14, links: ['core'], max: 20,
    cost: (l) => Math.ceil(2 * Math.pow(1.6, l)),
    desc: (l) => `Ion Source beam current ×${Math.pow(1.25, l).toFixed(2)} → ×${Math.pow(1.25, l + 1).toFixed(2)}`,
    apply: (m, l) => { m.channel.source *= Math.pow(1.25, l); } },
  { id: 'tunnel', name: 'Quantum Tunnelling', star: 'Betelgeuse', x: 0.78, y: 0.14, links: ['core'], max: 5,
    cost: (l) => 2 + 3 * l,
    desc: (l) => `Coulomb barriers −${8 * l}% → −${8 * (l + 1)}%`,
    apply: (m, l) => { m.barrier *= 1 - 0.08 * l; } },
  { id: 'ember', name: 'Ember Start', star: 'Vega', x: 0.22, y: 0.38, links: ['core'], max: 10,
    cost: (l) => 2 * (l + 1),
    desc: (l) => `Start each run with ${l ? fmtE(startEnergy(l)) : '0 eV'} → ${fmtE(startEnergy(l + 1))}`,
    apply: (m, l) => { m.startEnergy = startEnergy(l); } },
  { id: 'echo', name: 'Hoyle\'s Echo', star: 'Altair', x: 0.78, y: 0.38, links: ['core'], max: 5,
    cost: (l) => 3 + 2 * l,
    desc: (l) => `Hoyle window +${25 * l}% → +${25 * (l + 1)}%, reward ×${(1 + 0.5 * l).toFixed(1)} → ×${(1 + 0.5 * (l + 1)).toFixed(1)}`,
    apply: (m, l) => { m.hoyleWindow *= 1 + 0.25 * l; m.hoyleReward *= 1 + 0.5 * l; } },
  { id: 'capacitor', name: 'Offline Capacitor', star: 'Deneb', x: 0.09, y: 0.5, links: ['ember', 'mag'], max: 5,
    cost: (l) => 3 * (l + 1),
    desc: (l) => `Offline earnings cap ${2 + 2 * l} h → ${2 + 2 * (l + 1)} h`,
    apply: (m, l) => { m.offlineCapH += 2 * l; } },
  { id: 'cosmic', name: 'Cosmic Rays', star: 'Polaris', x: 0.5, y: 0.05, links: ['wind', 'tunnel'], max: 1,
    cost: () => 4,
    desc: (l) => l ? 'Spallation Target unlocked: forge Li, Be and B' : 'Unlocks the Spallation Target channel: forge lithium, beryllium and boron',
    apply: (m, l) => { if (l) m.spallation = true; } },
  { id: 'massive', name: 'Massive Star', star: 'Eta Carinae', x: 0.5, y: 0.47, links: ['core'], max: 1,
    cost: () => 8,
    desc: (l) => l ? 'Your stars are born above 8 Suns: carbon burning unlocked' : 'Your next stars are born above 8 Suns, hot enough to burn carbon. Unlocks stellar burning: neon to iron',
    apply: (m, l) => { if (l) m.massiveStar = true; } },
  { id: 'dust', name: 'Stardust Echo', star: 'Antares', x: 0.91, y: 0.27, links: ['tunnel', 'echo'], max: 20,
    cost: (l) => Math.ceil(3 * Math.pow(1.7, l)),
    desc: (l) => `Stardust gain ×${(1 + 0.25 * l).toFixed(2)} → ×${(1 + 0.25 * (l + 1)).toFixed(2)}`,
    apply: (m, l) => { m.stardust *= 1 + 0.25 * l; } },
  { id: 'mag', name: 'Magnetar', star: 'Capella', x: 0.09, y: 0.27, links: ['wind', 'ember'], max: 10,
    cost: (l) => Math.ceil(2 * Math.pow(1.6, l)),
    desc: (l) => `Dipoles & RF ×${(1 + 0.3 * l).toFixed(1)} → ×${(1 + 0.3 * (l + 1)).toFixed(1)}`,
    apply: (m, l) => { m.dipole *= 1 + 0.3 * l; m.rf *= 1 + 0.3 * l; } },
  // ---------------------------------------------------------------- southern sky (Phase 2)
  { id: 'burn', name: 'Shell Burning', star: 'Canopus', x: 0.2, y: 0.62, links: ['massive'], max: 25,
    cost: (l) => Math.ceil(10 * Math.pow(1.5, l)),
    desc: (l) => `Alpha-ladder burning ×${Math.pow(1.3, l).toFixed(2)} → ×${Math.pow(1.3, l + 1).toFixed(2)}`,
    apply: (m, l) => { for (const c of EVEN) m.channel[c] *= Math.pow(1.3, l); } },
  { id: 'odd', name: 'Odd Branches', star: 'Arcturus', x: 0.8, y: 0.62, links: ['massive'], max: 20,
    cost: (l) => Math.ceil(10 * Math.pow(1.55, l)),
    desc: (l) => `Odd-Z side branches (F, Na, Al, P, Cl, K, Sc, V, Mn) ×${Math.pow(1.4, l).toFixed(2)} → ×${Math.pow(1.4, l + 1).toFixed(2)}`,
    apply: (m, l) => { for (const c of ODD) m.channel[c] *= Math.pow(1.4, l); } },
  { id: 'wd', name: 'Degenerate Core', star: 'Sirius B', x: 0.5, y: 0.66, links: ['massive'], max: 6,
    cost: (l) => 15 + 10 * l,
    desc: (l) => `Photodisintegration losses −${Math.round((1 - Math.pow(0.88, l)) * 100)}% → −${Math.round((1 - Math.pow(0.88, l + 1)) * 100)}%`,
    apply: (m, l) => { m.photo *= Math.pow(0.88, l); } },
  { id: 'lumin', name: 'Synchrotron Light', star: 'Mira', x: 0.1, y: 0.78, links: ['burn'], max: 10,
    cost: (l) => Math.ceil(12 * Math.pow(1.6, l)),
    desc: (l) => `Component costs −${Math.round((1 - Math.pow(0.85, l)) * 100)}% → −${Math.round((1 - Math.pow(0.85, l + 1)) * 100)}%`,
    apply: (m, l) => { m.compDiscount *= Math.pow(0.85, l); } },
  { id: 'glow', name: 'Nickel Glow', star: 'Spica', x: 0.9, y: 0.78, links: ['odd'], max: 10,
    cost: (l) => Math.ceil(12 * Math.pow(1.6, l)),
    desc: (l) => `Radioactive decay energy ×${(1 + l).toFixed(0)} → ×${(2 + l).toFixed(0)}. Supernovae shine for months on ⁵⁶Ni decay`,
    apply: (m, l) => { m.decay *= 1 + l; } },
  { id: 'heart', name: 'Iron Heart', star: 'Achernar', x: 0.5, y: 0.8, links: ['wd'], max: 5,
    cost: (l) => 25 + 20 * l,
    desc: (l) => `Collapse bonus at 1.44 M☉ ×${3 + l} → ×${4 + l}`,
    apply: (m, l) => { m.coreBonus += l; } },
  { id: 'nova', name: 'Stardust Nova', star: 'Aldebaran', x: 0.5, y: 0.94, links: ['heart', 'lumin', 'glow'], max: 15,
    cost: (l) => Math.ceil(40 * Math.pow(1.8, l)),
    desc: (l) => `Stardust gain ×${Math.pow(1.4, l).toFixed(2)} → ×${Math.pow(1.4, l + 1).toFixed(2)}`,
    apply: (m, l) => { m.stardust *= Math.pow(1.4, l); } },
];

function startEnergy(l: number): number {
  return 1e7 * Math.pow(30, l - 1);
}

function fmtE(v: number): string {
  const pre = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y'];
  let i = 0;
  while (v >= 1000 && i < pre.length - 1) { v /= 1000; i++; }
  return `${v.toFixed(v < 10 ? 1 : 0)} ${pre[i]}eV`;
}

export const PERK_BY_ID = Object.fromEntries(PERKS.map((p) => [p.id, p]));
