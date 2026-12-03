import type { Mods } from '../core/mods';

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
  { id: 'core', name: 'Core Pressure', star: 'Sirius', x: 0.5, y: 0.5, links: [], max: 25,
    cost: (l) => Math.ceil(2 * Math.pow(1.5, l)),
    desc: (l) => `All reactions ×${Math.pow(1.2, l).toFixed(2)} → ×${Math.pow(1.2, l + 1).toFixed(2)}`,
    apply: (m, l) => { m.allRate *= Math.pow(1.2, l); } },
  { id: 'wind', name: 'Stellar Wind', star: 'Rigel', x: 0.22, y: 0.32, links: ['core'], max: 20,
    cost: (l) => Math.ceil(2 * Math.pow(1.6, l)),
    desc: (l) => `Ion Source beam current ×${Math.pow(1.25, l).toFixed(2)} → ×${Math.pow(1.25, l + 1).toFixed(2)}`,
    apply: (m, l) => { m.channel.source *= Math.pow(1.25, l); } },
  { id: 'tunnel', name: 'Quantum Tunnelling', star: 'Betelgeuse', x: 0.78, y: 0.3, links: ['core'], max: 5,
    cost: (l) => 2 + 3 * l,
    desc: (l) => `Coulomb barriers −${8 * l}% → −${8 * (l + 1)}%`,
    apply: (m, l) => { m.barrier *= 1 - 0.08 * l; } },
  { id: 'ember', name: 'Ember Start', star: 'Vega', x: 0.2, y: 0.7, links: ['core'], max: 10,
    cost: (l) => 2 * (l + 1),
    desc: (l) => `Start each run with ${l ? fmtE(startEnergy(l)) : '0 eV'} → ${fmtE(startEnergy(l + 1))}`,
    apply: (m, l) => { m.startEnergy = startEnergy(l); } },
  { id: 'echo', name: 'Hoyle\'s Echo', star: 'Altair', x: 0.8, y: 0.72, links: ['core'], max: 5,
    cost: (l) => 3 + 2 * l,
    desc: (l) => `Hoyle window +${25 * l}% → +${25 * (l + 1)}%, reward ×${(1 + 0.5 * l).toFixed(1)} → ×${(1 + 0.5 * (l + 1)).toFixed(1)}`,
    apply: (m, l) => { m.hoyleWindow *= 1 + 0.25 * l; m.hoyleReward *= 1 + 0.5 * l; } },
  { id: 'capacitor', name: 'Offline Capacitor', star: 'Deneb', x: 0.5, y: 0.86, links: ['ember', 'echo'], max: 5,
    cost: (l) => 3 * (l + 1),
    desc: (l) => `Offline earnings cap ${2 + 2 * l} h → ${2 + 2 * (l + 1)} h`,
    apply: (m, l) => { m.offlineCapH += 2 * l; } },
  { id: 'cosmic', name: 'Cosmic Rays', star: 'Polaris', x: 0.5, y: 0.12, links: ['wind', 'tunnel'], max: 1,
    cost: () => 4,
    desc: (l) => l ? 'Spallation Target unlocked: forge Li, Be and B' : 'Unlocks the Spallation Target channel: forge lithium, beryllium and boron',
    apply: (m, l) => { if (l) m.spallation = true; } },
  { id: 'massive', name: 'Massive Star', star: 'Eta Carinae', x: 0.5, y: 0.31, links: ['core'], max: 1,
    cost: () => 8,
    desc: (l) => l ? 'Your stars are born above 8 Suns: carbon burning unlocked' : 'Your next stars are born above 8 Suns, hot enough to burn carbon. Unlocks stellar burning: neon to iron',
    apply: (m, l) => { if (l) m.massiveStar = true; } },
  { id: 'dust', name: 'Stardust Echo', star: 'Antares', x: 0.88, y: 0.5, links: ['tunnel', 'echo'], max: 20,
    cost: (l) => Math.ceil(3 * Math.pow(1.7, l)),
    desc: (l) => `Stardust gain ×${(1 + 0.25 * l).toFixed(2)} → ×${(1 + 0.25 * (l + 1)).toFixed(2)}`,
    apply: (m, l) => { m.stardust *= 1 + 0.25 * l; } },
  { id: 'mag', name: 'Magnetar', star: 'Capella', x: 0.12, y: 0.5, links: ['wind', 'ember'], max: 10,
    cost: (l) => Math.ceil(2 * Math.pow(1.6, l)),
    desc: (l) => `Dipoles & RF ×${(1 + 0.3 * l).toFixed(1)} → ×${(1 + 0.3 * (l + 1)).toFixed(1)}`,
    apply: (m, l) => { m.dipole *= 1 + 0.3 * l; m.rf *= 1 + 0.3 * l; } },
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
