/**
 * Star classes. Every Stellar Collapse ignites a new star, and each new star is a different
 * kind: the scene takes its colours, so a prestige is something you can see. The order
 * alternates warm and cool so consecutive stars never look alike. Once all eight have burned,
 * the player picks the next one.
 */
export interface StarClass {
  id: string;
  /** spectral class as an astronomer writes it */
  cls: string;
  name: string;
  /** a real star of this kind */
  like: string;
  /** surface temperature, kelvin */
  temp: number;
  fact: string;
  look: StarLook;
  /** its s-process character: multipliers on the ¹³C Pocket and the ²²Ne Burner, and why */
  sp: { c13: number; ne22: number; note: string };
}

export interface StarLook {
  /** the star's own light: the glow behind the ring and the twinkle tint */
  glow: number;
  /** sky gradient top, middle, bottom, and the nebula blob behind the ring (css colours) */
  sky: [string, string, string];
  nebula: string;
  /** lab grid lines */
  grid: string;
  /** halo around the ring and the ring's guide lines */
  ringGlow: number;
  ringLine: number;
  /** the two counter-rotating beams */
  beamA: number;
  beamB: number;
}

export const STARS: StarClass[] = [
  {
    id: 'G', cls: 'G2 V', name: 'Yellow dwarf', like: 'the Sun', temp: 5800,
    fact: 'An ordinary, steady star. It burns hydrogen for about ten billion years.',
    look: { glow: 0xffd27a, sky: ['#070818', '#0a0d24', '#04050d'], nebula: 'rgba(58,92,255,0.16)', grid: 'rgba(90,120,255,0.05)', ringGlow: 0x3a5cff, ringLine: 0x5a78ff, beamA: 0xff4d6d, beamB: 0x4dc3ff },
    sp: { c13: 1.3, ne22: 0.4, note: 'Sun-like stars end as AGB giants with a carbon-13 pocket: the main s-process.' },
  },
  {
    id: 'K', cls: 'K1.5 III', name: 'Orange giant', like: 'Arcturus', temp: 4300,
    fact: 'A star past its prime, swollen to 25 times the Sun’s width as its core turns to helium.',
    look: { glow: 0xffa25a, sky: ['#140a14', '#1c0d1c', '#07040a'], nebula: 'rgba(255,120,60,0.15)', grid: 'rgba(255,150,100,0.05)', ringGlow: 0xff6a3d, ringLine: 0xff8f5a, beamA: 0xffd166, beamB: 0xff5cae },
    sp: { c13: 1.5, ne22: 0.4, note: 'An old giant on its way to the AGB: a good carbon-13 pocket, little neon-22.' },
  },
  {
    id: 'A', cls: 'A1 V', name: 'White star', like: 'Sirius', temp: 9900,
    fact: 'Twice the Sun’s mass and 25 times brighter: the brightest star in Earth’s night sky.',
    look: { glow: 0xeaf2ff, sky: ['#06121a', '#0a1a26', '#03080c'], nebula: 'rgba(120,220,255,0.14)', grid: 'rgba(140,220,255,0.05)', ringGlow: 0x5ce1ff, ringLine: 0x8fe8ff, beamA: 0xffffff, beamB: 0x5ce1ff },
    sp: { c13: 2.0, ne22: 0.6, note: 'Two to three Suns is the sweet spot: stars like this made most of the s-process barium and lead in the Solar System.' },
  },
  {
    id: 'B', cls: 'B8 Ia', name: 'Blue supergiant', like: 'Rigel', temp: 12100,
    fact: 'About 120,000 times as bright as the Sun. It will likely end as a supernova.',
    look: { glow: 0x9fc3ff, sky: ['#050a22', '#08103a', '#020410'], nebula: 'rgba(80,130,255,0.2)', grid: 'rgba(120,150,255,0.06)', ringGlow: 0x4d7dff, ringLine: 0x7fa3ff, beamA: 0x9fc3ff, beamB: 0xb28dff },
    sp: { c13: 0.7, ne22: 1.6, note: 'Hot enough in its helium core to burn neon-22: the weak s-process.' },
  },
  {
    id: 'M', cls: 'M1 Ia', name: 'Red supergiant', like: 'Betelgeuse', temp: 3600,
    fact: 'So large that it would swallow Jupiter’s orbit. Its outer layers are cool, its core is burning heavy elements.',
    look: { glow: 0xff5a3c, sky: ['#160606', '#200909', '#080203'], nebula: 'rgba(255,60,40,0.17)', grid: 'rgba(255,90,70,0.05)', ringGlow: 0xff3d3d, ringLine: 0xff6b5a, beamA: 0xffb347, beamB: 0xff3d6e },
    sp: { c13: 0.5, ne22: 2.0, note: 'A massive helium core burning neon-22: the weak s-process, copper to strontium.' },
  },
  {
    id: 'O', cls: 'O4 I', name: 'Blue-violet supergiant', like: 'Zeta Puppis', temp: 40000,
    fact: 'Among the hottest stars known. Its wind strips a Moon’s mass from it every few days.',
    look: { glow: 0xb3a1ff, sky: ['#0c0626', '#130a3a', '#05030f'], nebula: 'rgba(140,100,255,0.2)', grid: 'rgba(160,130,255,0.06)', ringGlow: 0x7c5cff, ringLine: 0xa48cff, beamA: 0xff7ce6, beamB: 0x7cf2ff },
    sp: { c13: 0.4, ne22: 1.8, note: 'Massive and short-lived: neon-22 burns in its core, carbon-13 barely forms.' },
  },
  {
    id: 'WR', cls: 'WN8', name: 'Wolf–Rayet star', like: 'WR 124', temp: 44000,
    fact: 'A star that has blown away its own hydrogen envelope, exposing its burning core inside a glowing nebula.',
    look: { glow: 0x9fffe0, sky: ['#03140f', '#062019', '#010806'], nebula: 'rgba(47,230,176,0.17)', grid: 'rgba(80,240,190,0.05)', ringGlow: 0x2fe6b0, ringLine: 0x6ff5cc, beamA: 0xd2ff5c, beamB: 0x2fe6b0 },
    sp: { c13: 0.3, ne22: 2.4, note: 'Its outer layers are gone and the bare helium core is a neon-22 furnace.' },
  },
  {
    id: 'LBV', cls: 'LBV', name: 'Luminous blue variable', like: 'Eta Carinae', temp: 36000,
    fact: 'Over 100 solar masses and unstable: in the 1840s it erupted and briefly became the second-brightest star in the sky.',
    look: { glow: 0xff9ae6, sky: ['#14051a', '#1e0828', '#07020a'], nebula: 'rgba(255,92,200,0.17)', grid: 'rgba(255,130,220,0.05)', ringGlow: 0xff5cc8, ringLine: 0xff8fdc, beamA: 0x7cf2ff, beamB: 0xff5cc8 },
    sp: { c13: 0.4, ne22: 2.2, note: 'Shedding mass in giant eruptions, its core runs hot: neon-22 neutrons.' },
  },
];

export const STAR_BY_ID: Record<string, StarClass> = Object.fromEntries(STARS.map((x) => [x.id, x]));

/** How many star classes the player has seen: one per star burned so far, up to all of them. */
export function starsUnlocked(collapses: number): number {
  return Math.min(STARS.length, collapses + 1);
}

/** The class a new star takes by default after `collapses` collapses: the next in order, then cycling. */
export function defaultStar(collapses: number): string {
  return STARS[collapses % STARS.length].id;
}

export function fmtTemp(k: number): string {
  return `${k.toLocaleString('en-GB')} K`;
}
