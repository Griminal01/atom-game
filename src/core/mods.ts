import { CHANNELS, type ChannelId } from '../data/channels';

/** Every multiplier in the game, rebuilt from research, perks, scientists and buffs. */
export interface Mods {
  allRate: number;
  channel: Record<ChannelId, number>;
  energy: number;
  dipole: number;
  rf: number;
  quad: number;
  cryo: number;
  detector: number;
  data: number;
  heat: number;
  barrier: number; // multiplier on Coulomb barriers (<1 is good)
  tap: number;
  comboWindowMs: number;
  hoyleWindow: number;
  hoyleReward: number;
  offlineCapH: number;
  autoVent: boolean;
  startEnergy: number;
  stardust: number;
  quenchChance: number;
  exoticFreq: number;
  spallation: boolean;
  massiveStar: boolean; // Massive Star perk: carbon burning and beyond
  photo: number; // multiplier on iron photodisintegration losses (<1 is good)
  decay: number; // multiplier on radioactive decay energy
  coreBonus: number; // collapse bonus at the Chandrasekhar limit is 1 + coreBonus
  costDiscount: number; // multiplier on channel costs
  compDiscount: number; // multiplier on component place/upgrade costs
  adjacency: number; // scales the bonus part of neighbour bonuses (1.25 → 1 + 0.25·adjacency)
  ipBonus: number; // detector-at-IP multiplier
  autoBuy: boolean; // PLC Sequencer: buys reaction levels
  autoUpgrade: boolean; // Interlock Logic: upgrades components, holding heat under 95%
  advisor: number; // Stanisław Ulam's level: 1 ⚡ best value, 2 ★ next element, 3 buy best, 4 chase, 5 plan
  engineer: number; // John Adams's level: 1 blueprint, rebuild & survey; 2 auto-rebuild; 3 optimise
  autoResearch: boolean; // Grant Committee: buys affordable research
  autoHoyle: boolean; // Resonance Lock-in: missed Hoyle windows resolve as Good
  noResearch: boolean; // Grant Freeze experiment
  // Phase 3: the s-process
  capture: number; // neutron capture cross-sections (>1 is faster climbing)
  poison: number; // neutrons lost to light poisons (<1 is good)
  seedKeep: number; // share of the seed pool a new star inherits
  hotCell: number; // Hot Cell heat → energy multiplier strength
  density: number; // extra orders of magnitude of neutron density at branch points
  autoAim: boolean; // Exposure Controller: aims at the next discovery
  // Phase 4: supernovae, the r-process and decay chains
  perkCost: number; // multiplier on constellation perk costs
  novaSeeds: number; // iron seeds a supernova adds to the pool
  keepDust: number; // share of Stardust kept through a supernova
  floodYield: number; // Neutron Flood matter
  fission: number; // fission Stardust from an overshot flood
  grb: number; // energy multiplier for the first 10 minutes of a run (1 = none)
  remnant: number; // Remnant Mass gain
  pulsarBoost: number; // strength of the Pulsar branch
  accretionBoost: number; // strength of the Accretion branch
  ingrowth: number; // decay chains grow toward equilibrium this much faster
  assay: number; // chain bars count this many times the atoms present
  chainHeat: number; // decay-chain heat → energy multiplier strength
  okloPower: number; // Control Rods: how hard the pile can be run
  autoFreeze: boolean; // Freeze-out Controller
}

export function baseMods(): Mods {
  return {
    allRate: 1,
    channel: Object.fromEntries(CHANNELS.map((c) => [c.id, 1])) as Record<ChannelId, number>,
    energy: 1,
    dipole: 1, rf: 1, quad: 1, cryo: 1, detector: 1, data: 1,
    heat: 1, barrier: 1,
    tap: 1, comboWindowMs: 110,
    hoyleWindow: 1, hoyleReward: 1,
    offlineCapH: 2,
    autoVent: false,
    startEnergy: 0,
    stardust: 1,
    quenchChance: 1,
    exoticFreq: 1,
    spallation: false,
    massiveStar: false,
    photo: 1,
    decay: 1,
    coreBonus: 2,
    costDiscount: 1,
    compDiscount: 1,
    adjacency: 1,
    ipBonus: 2,
    autoBuy: false,
    autoUpgrade: false,
    advisor: 0,
    engineer: 0,
    autoResearch: false,
    autoHoyle: false,
    noResearch: false,
    capture: 1,
    poison: 1,
    seedKeep: 0.6,
    hotCell: 0.1,
    density: 0,
    autoAim: false,
    perkCost: 1,
    novaSeeds: 1,
    keepDust: 0,
    floodYield: 1,
    fission: 1,
    grb: 1,
    remnant: 1,
    pulsarBoost: 1,
    accretionBoost: 1,
    ingrowth: 1,
    assay: 1,
    chainHeat: 0.05,
    okloPower: 1,
    autoFreeze: false,
  };
}
