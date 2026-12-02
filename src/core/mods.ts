import type { ChannelId } from '../data/channels';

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
  costDiscount: number; // multiplier on channel costs
}

export function baseMods(): Mods {
  return {
    allRate: 1,
    channel: { source: 1, pp: 1, pd: 1, he3: 1, alpha3: 1, cno: 1, calpha: 1, spall: 1 },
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
    costDiscount: 1,
  };
}
