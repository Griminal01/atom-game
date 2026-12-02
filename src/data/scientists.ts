import type { Mods } from '../core/mods';

export interface ScientistDef {
  id: string;
  name: string;
  years: string;
  title: string;
  bio: string;
  color: string;
  initials: string;
  recruitQuarks: number;
  /** data cost to reach level L+1 */
  levelCost: (level: number) => number;
  perk: (level: number) => string;
  apply: (m: Mods, level: number) => void;
}

export const SCIENTISTS: ScientistDef[] = [
  {
    id: 'bethe', name: 'Hans Bethe', years: '1906–2005', title: 'Stellar Energy',
    bio: 'Worked out in 1938–39 how stars shine: the pp-chain and the CNO cycle. Nobel Prize 1967.',
    color: '#5cc8ff', initials: 'HB', recruitQuarks: 10,
    levelCost: (l) => 50 * Math.pow(3, l),
    perk: (l) => `pp Fusion & CNO ×${(1 + 0.5 * l).toFixed(1)}`,
    apply: (m, l) => { m.channel.cno *= 1 + 0.5 * l; m.channel.pp *= 1 + 0.5 * l; },
  },
  {
    id: 'hoyle', name: 'Fred Hoyle', years: '1915–2001', title: 'The Resonance',
    bio: 'Predicted the 7.65 MeV state of carbon-12 because life exists. Co-author of the famous B²FH paper on element origins.',
    color: '#7cf2c8', initials: 'FH', recruitQuarks: 15,
    levelCost: (l) => 80 * Math.pow(3, l),
    perk: (l) => `Triple-alpha ×${(1 + 0.5 * l).toFixed(1)}, Hoyle window +${10 * l}%`,
    apply: (m, l) => { m.channel.alpha3 *= 1 + 0.5 * l; m.hoyleWindow *= 1 + 0.1 * l; m.hoyleReward *= 1 + 0.2 * l; },
  },
];

export const SCIENTIST_BY_ID = Object.fromEntries(SCIENTISTS.map((s) => [s.id, s]));
