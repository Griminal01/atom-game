import { Texture } from 'pixi.js';

const cache = new Map<string, Texture>();

function canvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function cached(key: string, make: () => HTMLCanvasElement): Texture {
  let t = cache.get(key);
  if (!t) {
    t = Texture.from(make());
    cache.set(key, t);
  }
  return t;
}

/** Soft white radial glow, tint it per use. */
export function glowTex(): Texture {
  return cached('glow', () => {
    const [c, g] = canvas(128);
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, 'rgba(255,255,255,0.75)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return c;
  });
}

/** Hard bright dot with a small halo, for bunches and sparks. */
export function dotTex(): Texture {
  return cached('dot', () => {
    const [c, g] = canvas(32);
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    return c;
  });
}

/** Elongated streak for spark particles (points along +x). */
export function streakTex(): Texture {
  return cached('streak', () => {
    const [c, g] = canvas(64, 8);
    const gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.7)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(32, 4, 32, 3, 0, 0, Math.PI * 2);
    g.fill();
    return c;
  });
}

/** Ring of light, used for shockwaves and the approach ring. */
export function ringTex(): Texture {
  return cached('ring', () => {
    const [c, g] = canvas(256);
    const gr = g.createRadialGradient(128, 128, 90, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.7, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return c;
  });
}

/** Swirling plasma texture for the stellar core. */
export function swirlTex(): Texture {
  return cached('swirl', () => {
    const S = 256;
    const [c, g] = canvas(S);
    g.translate(S / 2, S / 2);
    for (let arm = 0; arm < 5; arm++) {
      g.save();
      g.rotate((arm / 5) * Math.PI * 2);
      for (let i = 0; i < 60; i++) {
        const t = i / 60;
        const r = 10 + t * 110;
        const a = t * 2.6;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        const gr = g.createRadialGradient(x, y, 0, x, y, 14 * (1 - t) + 4);
        gr.addColorStop(0, `rgba(255,255,255,${0.22 * (1 - t)})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, 14 * (1 - t) + 4, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    return c;
  });
}

const PROTON = ['#ffd0d8', '#ff4d6d', '#8a1030'];
const NEUTRON = ['#eef4ff', '#8ea6c4', '#2b3a55'];

/**
 * A nucleus drawn from its real proton/neutron count, packed on a golden-angle
 * spiral with shaded spheres. Every isotope looks different and correct.
 */
export function nucleusTex(z: number, n: number, px = 14): Texture {
  return cached(`nuc:${z}:${n}:${px}`, () => {
    const count = z + n;
    const pts: { x: number; y: number; p: boolean; d: number }[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const r = px * 0.62 * Math.sqrt(i);
      const a = i * golden;
      // spread protons evenly through the cluster (Bresenham-style)
      const isP = Math.floor(((i + 1) * z) / count) > Math.floor((i * z) / count);
      // fake depth: inner nucleons sit "in front"
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.92, p: isP, d: -r + ((i * 37) % 7) });
    }
    const R = px * 0.62 * Math.sqrt(Math.max(1, count - 1)) + px;
    const S = Math.ceil(R * 2 + 4);
    const [c, g] = canvas(S);
    g.translate(S / 2, S / 2);
    pts.sort((a, b) => a.d - b.d);
    for (const q of pts) {
      const col = q.p ? PROTON : NEUTRON;
      const rr = px * 0.5;
      const gr = g.createRadialGradient(q.x - rr * 0.35, q.y - rr * 0.4, rr * 0.1, q.x, q.y, rr);
      gr.addColorStop(0, col[0]);
      gr.addColorStop(0.45, col[1]);
      gr.addColorStop(1, col[2]);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(q.x, q.y, rr, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  });
}

/** Data URL version for use in DOM <img> tags (codex, cards). */
const urlCache = new Map<string, string>();
export function nucleusDataUrl(z: number, n: number, px = 16): string {
  const key = `${z}:${n}:${px}`;
  let u = urlCache.get(key);
  if (!u) {
    const t = nucleusTex(z, n, px);
    const src = t.source.resource as HTMLCanvasElement;
    u = src.toDataURL();
    urlCache.set(key, u);
  }
  return u;
}

export interface SkyLook { sky: [string, string, string]; nebula: string; grid: string }

/** Vertical deep-space gradient tinted by the current star, a nebula behind the ring, and a faint lab grid. */
export function backgroundCanvas(w: number, h: number, look: SkyLook, ny = 0.4): HTMLCanvasElement {
  const [c, g] = canvas(Math.max(2, Math.ceil(w)), Math.max(2, Math.ceil(h)));
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, look.sky[0]);
  gr.addColorStop(0.5, look.sky[1]);
  gr.addColorStop(1, look.sky[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  // the star's nebula, centred behind the ring
  const nr = Math.max(w, h) * 0.55;
  const nb = g.createRadialGradient(w / 2, h * ny, 0, w / 2, h * ny, nr);
  nb.addColorStop(0, look.nebula);
  nb.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = nb;
  g.fillRect(0, 0, w, h);
  // grid
  g.strokeStyle = look.grid;
  g.lineWidth = 1;
  const step = 28;
  for (let x = (w / 2) % step; x < w; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // vignette
  const v = g.createRadialGradient(w / 2, h * 0.4, Math.min(w, h) * 0.2, w / 2, h * 0.4, Math.max(w, h) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  return c;
}
