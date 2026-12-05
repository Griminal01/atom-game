import { Application, Circle, Container, Graphics, Rectangle, Sprite, Text, type Texture } from 'pixi.js';
import { AdvancedBloomFilter, ShockwaveFilter } from 'pixi-filters';
import { BEAT, beatPhase } from '../beat';
import type { SlotStat } from '../core/rules';
import type { ExoticKind } from '../core/sim';
import type { Slot } from '../core/state';
import { COMP_BY_ID, RING_SLOTS, RINGS, ringOf } from '../data/components';
import { ISOTOPES, type Iso } from '../data/isotopes';
import { STAR_BY_ID, STARS, type StarLook } from '../data/stars';
import { backgroundCanvas, dotTex, glowTex, nucleusTex, ringTex, streakTex, swirlTex } from './textures';
import { Texture as PixiTexture } from 'pixi.js';

export type Quality = 'low' | 'med' | 'high';

export interface RenderView {
  slots: (Slot | null)[];
  slotStats: SlotStat[];
  selectedSlot: number | null;
  simTime: number;
  beam: number;
  lumi: number;
  heatRatio: number;
  coreColor: number;
  stocks: Record<Iso, number>;
  combo: number;
  quality: Quality;
  /** false before the Ion Source exists: only hand-fired bunches circulate */
  beamOn: boolean;
  /** rings built: 2 adds the Synchrotron around the Booster */
  rings: number;
  /** the current star's class: sets the scene's colours */
  star: string;
  /** beam steering: orbit drift 0..1, or -1 before steering is on the Star Ladder */
  orbit: number;
}

interface Particle {
  s: Sprite;
  life: number;
  max: number;
  vx: number;
  vy: number;
  drag: number;
  grow: number;
  baseScale: number;
  fade: boolean;
  /** optional custom path update */
  path?: (p: Particle, t: number) => void;
  onDone?: () => void;
}

export interface Popup { t: Text; life: number; max: number; vy: number; y0: number }

interface Exotic {
  root: Container;
  kind: ExoticKind;
  t: number;
  dur: number;
  y0: number;
  dir: number;
  caught: boolean;
}

const EXOTIC_STYLE: Record<ExoticKind, { color: number; label: string }> = {
  higgs: { color: 0xffd43b, label: 'H⁰' },
  muon: { color: 0x51e8a0, label: 'μ' },
  tetraquark: { color: 0xff922b, label: 'T' },
  pentaquark: { color: 0xcc5de8, label: 'P' },
  darkmatter: { color: 0x9aa5ff, label: '?' },
};

const SLOTS = RING_SLOTS;

export class Renderer {
  app = new Application();
  private root = new Container();
  private bg = new Sprite();
  private stars = new Container();
  private ringG = new Graphics();
  private ringGlow = new Sprite();
  /** the current star's own light, a soft glow behind the ring */
  private starGlow = new Sprite();
  private look: StarLook = STARS[0].look;
  private lookId = '';
  private slotLayer = new Container();
  private glowLayer = new Container(); // additive, bloom applied on high
  private beamLayer = new Container();
  private coreLayer = new Container();
  private nucleiLayer = new Container();
  private fxLayer = new Container();
  private exoticLayer = new Container();
  private popupLayer = new Container();
  private cine = new Container();

  private W = 0;
  private H = 0;
  private top = 120;
  private bottom = 300;
  cx = 0;
  cy = 0;
  R = 100;
  private bgKey = '';

  /** [ring][direction] bunch sprites */
  private bunches: Sprite[][][] = [[[], []], [[], []]];
  /** 0 = Booster alone fills the view, 1 = zoomed out to show the Synchrotron around it */
  private mix = 0;
  private mixTarget = 0;
  private mixInit = false;
  private bunchAngle = 0;
  /** start times (s) of hand-fired bunches */
  private shots: number[] = [];
  private coreGlow = new Sprite();
  private coreSwirlA = new Sprite();
  private coreSwirlB = new Sprite();
  private coreDot = new Sprite();
  private approach = new Sprite();
  private hitCore = new Container();
  private slotNodes: { c: Container; g: Graphics; glow: Sprite; label: Text; key: string }[] = [];
  private particles: Particle[] = [];
  private pool: Sprite[] = [];
  private popups: Popup[] = [];
  private textPool: Text[] = [];
  private exotics: Exotic[] = [];
  private floaters: { s: Sprite; a: number; r: number; w: number; bob: number }[] = [];
  private floaterKey = '';
  private shake = 0;
  /** reduce motion: no shake, softer flashes */
  calm = false;
  private bloom: AdvancedBloomFilter | null = null;
  private shock: ShockwaveFilter | null = null;
  private shockT = -1;
  private view: RenderView | null = null;
  private corePulse = 0;
  private fpsAvg = 60;
  private quality: Quality = 'high';

  onSlotTap: (i: number) => void = () => {};
  onCoreTap: (x: number, y: number) => void = () => {};
  /** a drag that pushes the drifting orbit back toward centre: amount in full-drift units */
  onSteer: (amount: number) => void = () => {};
  private orbitG = new Graphics();
  /** drawn orbit drift, eased toward the sim's so a drag feels immediate */
  private orbitShown = 0;
  private drag: { x: number; y: number; moved: number } | null = null;
  onExoticCatch: (kind: ExoticKind) => void = () => {};
  onLowFps: () => void = () => {};

  /** Back to full frame rate (a touch, or something worth watching). */
  wake(): void {
    this.touchedAt = performance.now();
    if (this.dozing) { this.dozing = false; this.app.ticker.maxFPS = 0; this.fpsAvg = 60; }
  }

  /** Repaint the scene in a star class's colours; `ignite` adds a flash for a new star. */
  setStar(id: string, ignite = false): void {
    const st = STAR_BY_ID[id] ?? STARS[0];
    this.lookId = st.id;
    this.look = st.look;
    const L = st.look;
    this.ringGlow.tint = L.ringGlow;
    this.starGlow.tint = L.glow;
    for (const ring of this.bunches) {
      ring[0].forEach((s) => { s.tint = L.beamA; });
      ring[1].forEach((s) => { s.tint = L.beamB; });
    }
    const tw = mixColor(0xffffff, L.glow, 0.45);
    for (const s of this.stars.children as Sprite[]) s.tint = tw;
    this.bgKey = '';
    if (this.W > 0) this.layout();
    if (ignite) {
      this.wake();
      this.flash(this.cx, this.cy, L.glow, this.R * 2.4, 1.1);
      this.ring(this.cx, this.cy, L.glow, this.R * 0.6, 1.2);
      this.spark(this.cx, this.cy, L.glow, 40, this.R * 2.6, 1.2);
    }
  }

  private cineActive(): boolean { return this.cine.children.length > 0; }
  /** last touch anywhere; after a while untouched the scene drops to 30 fps to save battery */
  private touchedAt = performance.now();
  private dozing = false;
  private static readonly DOZE_MS = 45000;

  async init(host: HTMLElement, quality: Quality): Promise<void> {
    this.quality = quality;
    await this.app.init({
      resizeTo: window,
      background: '#05060f',
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : quality === 'med' ? 2 : 3),
      autoDensity: true,
      powerPreference: 'high-performance',
    });
    host.appendChild(this.app.canvas);
    window.addEventListener('pointerdown', () => this.wake(), { passive: true });
    window.addEventListener('wheel', () => this.wake(), { passive: true });
    const st = this.app.stage;
    st.addChild(this.root);
    this.root.addChild(this.bg, this.stars, this.starGlow, this.ringGlow, this.ringG, this.orbitG, this.glowLayer, this.slotLayer, this.nucleiLayer, this.exoticLayer, this.popupLayer, this.cine);
    this.glowLayer.addChild(this.beamLayer, this.coreLayer, this.fxLayer);

    this.ringGlow.texture = ringTex();
    this.ringGlow.anchor.set(0.5);
    this.ringGlow.blendMode = 'add';
    this.ringGlow.tint = this.look.ringGlow;
    this.ringGlow.alpha = 0.45;
    this.starGlow.texture = glowTex();
    this.starGlow.anchor.set(0.5);
    this.starGlow.blendMode = 'add';
    this.starGlow.tint = this.look.glow;
    this.starGlow.alpha = 0.16;

    // core
    for (const s of [this.coreGlow, this.coreSwirlA, this.coreSwirlB, this.coreDot, this.approach]) {
      s.anchor.set(0.5);
      s.blendMode = 'add';
      this.coreLayer.addChild(s);
    }
    this.coreGlow.texture = glowTex();
    this.coreSwirlA.texture = swirlTex();
    this.coreSwirlB.texture = swirlTex();
    this.coreDot.texture = glowTex();
    this.approach.texture = ringTex();

    this.hitCore.eventMode = 'static';
    this.hitCore.cursor = 'pointer';
    this.hitCore.on('pointerdown', (e) => this.onCoreTap(e.global.x, e.global.y));
    this.root.addChildAt(this.hitCore, 2);
    this.initSteering();

    // bunches
    for (let r = 0; r < 2; r++) {
      for (let b = 0; b < 2; b++) {
        for (let i = 0; i < 12 * 9; i++) {
          const s = new Sprite(dotTex());
          s.anchor.set(0.5);
          s.blendMode = 'add';
          s.tint = b === 0 ? this.look.beamA : this.look.beamB;
          s.visible = false;
          this.beamLayer.addChild(s);
          this.bunches[r][b].push(s);
        }
      }
    }

    // slots
    for (let i = 0; i < SLOTS; i++) {
      const c = new Container();
      const glow = new Sprite(glowTex());
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      const g = new Graphics();
      const label = new Text({ text: '', style: { fontFamily: '"Chakra Petch", system-ui, sans-serif', fontSize: 11, fill: 0xffffff, fontWeight: '700' } });
      label.anchor.set(0.5);
      c.addChild(glow, g, label);
      c.eventMode = 'static';
      c.cursor = 'pointer';
      c.on('pointertap', () => this.onSlotTap(i));
      this.slotLayer.addChild(c);
      this.slotNodes.push({ c, g, glow, label, key: '' });
    }

    // stars
    for (let i = 0; i < 90; i++) {
      const s = new Sprite(dotTex());
      s.anchor.set(0.5);
      s.alpha = 0.2 + Math.random() * 0.5;
      s.scale.set(0.08 + Math.random() * 0.12);
      (s as Sprite & { tw: number }).tw = Math.random() * Math.PI * 2;
      this.stars.addChild(s);
    }

    this.setQuality(quality);
    this.app.renderer.on('resize', () => this.layout());
    this.layout();
    this.app.ticker.add((t) => this.frame(t.deltaMS / 1000));
  }

  setQuality(q: Quality): void {
    this.quality = q;
    if (q === 'high') {
      this.bloom ??= new AdvancedBloomFilter({ threshold: 0.35, bloomScale: 1.1, brightness: 1.05, blur: 5, quality: 4 });
      this.glowLayer.filters = [this.bloom];
    } else {
      this.glowLayer.filters = [];
    }
  }

  setLayout(top: number, bottom: number): void {
    if (top === this.top && bottom === this.bottom) return;
    this.top = top;
    this.bottom = bottom;
    this.layout();
  }

  private layout(): void {
    this.W = this.app.screen.width;
    this.H = this.app.screen.height;
    const avail = Math.max(90, this.H - this.top - this.bottom);
    this.cx = this.W / 2;
    this.cy = this.top + avail / 2;
    this.R = Math.max(36, Math.min(this.W * 0.38, avail * 0.4));
    // the backdrop only depends on the screen size; skip the rebuild while the sheet animates
    const size = `${this.W}x${this.H}`;
    const bgKey = `${size}:${this.lookId}`;
    if (bgKey !== this.bgKey) {
      const resized = !this.bgKey.startsWith(size + ':');
      this.bgKey = bgKey;
      const old = this.bg.texture;
      this.bg.texture = PixiTexture.from(backgroundCanvas(this.W, this.H, this.look, 0.36));
      if (old && old !== PixiTexture.EMPTY) old.destroy(true);
      if (resized) for (const s of this.stars.children) s.position.set(Math.random() * this.W, Math.random() * this.H);
    }
    this.ringGlow.position.set(this.cx, this.cy);
    const Ro = this.ringR(0) * (1 - this.mix) + this.ringR(1) * this.mix;
    this.ringGlow.scale.set((Ro / 77) * 1.0);
    this.starGlow.position.set(this.cx, this.cy);
    this.starGlow.scale.set((Ro * 2.3) / 128);
    // the core is the tap target; with two rings keep it inside the Booster so Synchrotron slots stay tappable
    this.hitCore.hitArea = new Circle(this.cx, this.cy, this.mix > 0.5 ? this.ringR(0) * 1.05 : this.R * 0.82);
    for (const n of this.slotNodes) n.key = '';
    this.floaterKey = '';
  }

  // ---------------------------------------------------------------- frame

  update(v: RenderView): void {
    this.view = v;
    if (v.quality !== this.quality) this.setQuality(v.quality);
    if (v.star !== this.lookId) this.setStar(v.star, this.lookId !== '' && this.W > 0);
    this.drawRing(v);
    this.syncFloaters(v);
  }

  private frame(dt: number): void {
    dt = Math.min(dt, 0.1);
    this.fpsAvg = this.fpsAvg * 0.98 + (1 / Math.max(dt, 1e-3)) * 0.02;
    if (!this.dozing && performance.now() - this.touchedAt > Renderer.DOZE_MS && !this.cineActive()) {
      this.dozing = true;
      this.app.ticker.maxFPS = 30;
    }
    // the dozing cap is deliberate; only judge the device while it is awake
    if (!this.dozing && this.quality !== 'low' && this.fpsAvg < 35 && performance.now() > 15000) {
      this.fpsAvg = 60;
      this.onLowFps();
    }
    const v = this.view;
    const now = performance.now() / 1000;

    // stars twinkle
    for (const s of this.stars.children as (Sprite & { tw: number })[]) {
      s.tw += dt * 1.3;
      s.alpha = 0.25 + Math.sin(s.tw) * 0.2;
    }

    // beams
    const beam = v?.beam ?? 1;
    const lumi = v?.lumi ?? 1;
    const speed = 0.8 + 0.45 * Math.log10(1 + beam * 5);
    this.bunchAngle += speed * dt;
    const perBeam = Math.max(2, Math.min(this.quality === 'low' ? 5 : 10, 2 + Math.floor(Math.log2(lumi) * 1.2)));
    const trail = this.quality === 'low' ? 3 : 8;
    // the zoom-out to the Synchrotron eases in over a couple of seconds
    if (this.mix !== this.mixTarget) {
      const d = this.mixTarget - this.mix;
      this.mix = Math.abs(d) < 0.003 ? this.mixTarget : this.mix + d * Math.min(1, dt * 1.6);
      this.layout();
      if (v) this.drawRing(v);
    }
    const R = this.coreR();
    // hand-fired bunches: injected at the bottom, they meet at the interaction point and fade
    const SHOT = 0.45;
    this.shots = this.shots.filter((t0) => now - t0 < SHOT * 1.6).slice(-10);
    const beamOn = v?.beamOn ?? true;
    const off = this.orbitFrame(dt);
    for (let r = 0; r < 2; r++) {
      const rr0 = this.ringR(r);
      const ringA = this.ringAlpha(r);
      for (let b = 0; b < 2; b++) {
        const dir = b === 0 ? 1 : -1;
        const sprites = this.bunches[r][b];
        let k = 0;
        const list = ringA <= 0.01 ? []
          : beamOn
            ? Array.from({ length: perBeam }, (_, i) => ({ base: -Math.PI / 2 + dir * this.bunchAngle * (r ? 0.8 : 1) + (i / perBeam) * Math.PI * 2, a: ringA }))
            : r === 0 ? this.shots.map((t0) => {
                const f = (now - t0) / SHOT;
                return { base: Math.PI / 2 + dir * Math.min(f, 1) * Math.PI, a: f < 1 ? 1 : Math.max(0, 1 - (f - 1) / 0.6) };
              }) : [];
        for (const { base, a: fade } of list) {
          for (let j = 0; j < trail; j++) {
            const s = sprites[k++];
            const a = base - dir * j * (r ? 0.024 : 0.032);
            const rr = rr0 + (b === 0 ? -2 : 2);
            s.visible = true;
            s.position.set(this.cx + off.x + Math.cos(a) * rr, this.cy + off.y + Math.sin(a) * rr);
            const f = 1 - j / trail;
            s.alpha = f * (j === 0 ? 1 : 0.6) * fade;
            s.scale.set((j === 0 ? 0.55 : 0.4 * f + 0.1) * (Math.max(rr0, 60) / 140));
          }
        }
        for (; k < sprites.length; k++) sprites[k].visible = false;
      }
    }

    // core
    const phase = beatPhase();
    const pulse = Math.exp(-phase * 7);
    this.corePulse = Math.max(0, this.corePulse - dt * 3);
    const col = v?.coreColor ?? 0xff6b8a;
    const rc = R * (0.27 + 0.08 * this.mix) * (1 + 0.05 * pulse + 0.12 * this.corePulse);
    this.coreGlow.position.set(this.cx, this.cy);
    this.coreGlow.tint = col;
    this.coreGlow.scale.set((rc * 3.4) / 128);
    this.coreGlow.alpha = 0.55 + 0.25 * pulse;
    this.coreSwirlA.position.set(this.cx, this.cy);
    this.coreSwirlB.position.set(this.cx, this.cy);
    this.coreSwirlA.rotation += dt * 0.6;
    this.coreSwirlB.rotation -= dt * 0.9;
    this.coreSwirlA.tint = col;
    this.coreSwirlB.tint = 0xffffff;
    this.coreSwirlA.scale.set((rc * 2.3) / 256);
    this.coreSwirlB.scale.set((rc * 1.7) / 256);
    this.coreSwirlB.alpha = 0.5;
    this.coreDot.position.set(this.cx, this.cy);
    this.coreDot.scale.set((rc * 1.3) / 128);
    this.coreDot.tint = 0xffffff;
    this.coreDot.alpha = 0.85;
    // rhythm approach ring: closes onto the core on every beat
    const combo = v?.combo ?? 0;
    this.approach.position.set(this.cx, this.cy);
    const ap = 1 - phase;
    this.approach.scale.set(((rc * (1.05 + ap * 1.6)) / 77));
    this.approach.alpha = (combo > 0 ? 0.55 : 0.18) * (1 - ap * 0.7);
    this.approach.tint = combo >= 10 ? 0xffd43b : 0x9ad7ff;

    // floaters orbit
    for (const f of this.floaters) {
      f.a += f.w * dt;
      f.bob += dt;
      const r = f.r * R + Math.sin(f.bob) * 3;
      f.s.position.set(this.cx + Math.cos(f.a) * r, this.cy + Math.sin(f.a) * r * 0.96);
    }

    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      const t = p.life / p.max;
      if (t >= 1) {
        p.onDone?.();
        this.release(p.s);
        this.particles.splice(i, 1);
        continue;
      }
      if (p.path) p.path(p, t);
      else {
        p.s.x += p.vx * dt;
        p.s.y += p.vy * dt;
        p.vx *= Math.pow(p.drag, dt);
        p.vy *= Math.pow(p.drag, dt);
      }
      if (p.fade) p.s.alpha = 1 - t;
      if (p.grow) p.s.scale.set(p.baseScale * (1 + p.grow * t));
    }

    // popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life += dt;
      const t = p.life / p.max;
      if (t >= 1) {
        p.t.visible = false;
        this.textPool.push(p.t);
        this.popups.splice(i, 1);
        continue;
      }
      p.t.y += p.vy * dt;
      p.t.alpha = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.6) / 0.4);
      const sc = t < 0.12 ? 0.6 + (t / 0.12) * 0.5 : 1.1 - Math.min(0.1, (t - 0.12));
      p.t.scale.set(sc);
    }

    // exotic particles
    for (let i = this.exotics.length - 1; i >= 0; i--) {
      const e = this.exotics[i];
      e.t += dt;
      const t = e.t / e.dur;
      if (t >= 1 || e.caught) {
        e.root.destroy({ children: true });
        this.exotics.splice(i, 1);
        continue;
      }
      const x = e.dir > 0 ? -40 + t * (this.W + 80) : this.W + 40 - t * (this.W + 80);
      const y = e.y0 + Math.sin(t * Math.PI * 3) * 40;
      e.root.position.set(x, y);
      e.root.rotation += dt * 2;
      const head = e.root.children[1] as Sprite;
      head.scale.set(0.5 + Math.sin(now * 10) * 0.08);
      if (Math.random() < dt * 30) this.spark(x, y, EXOTIC_STYLE[e.kind].color, 1, 60, 0.5);
    }

    // shockwave filter
    if (this.shock && this.shockT >= 0) {
      this.shockT += dt;
      this.shock.time = this.shockT;
      if (this.shockT > 1.4) {
        this.shockT = -1;
        this.root.filters = [];
      }
    }

    // screen shake
    if (this.calm) this.shake = 0;
    if (this.shake > 0.1) {
      this.root.position.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= Math.pow(0.02, dt);
    } else {
      this.root.position.set(0, 0);
    }
  }

  // ---------------------------------------------------------------- ring

  // ---------------------------------------------------------------- beam steering

  /** Which way the orbit has drifted: turns slowly, so the drag direction changes from star to star. */
  private orbitDir(): { x: number; y: number } {
    const a = 0.9 + (this.view?.simTime ?? 0) * 0.015;
    return { x: Math.cos(a), y: Math.sin(a) };
  }

  /** Screen offset of the circulating beam for the drawn drift. */
  private orbitOffset(): { x: number; y: number } {
    const d = this.orbitShown;
    if (d <= 0) return { x: 0, y: 0 };
    const u = this.orbitDir();
    const k = d * this.coreR() * 0.16;
    return { x: u.x * k, y: u.y * k };
  }

  /** Ease the drawn drift and redraw the real orbit and its drag hint. Returns the beam offset. */
  private orbitFrame(dt: number): { x: number; y: number } {
    const target = Math.max(0, this.view?.orbit ?? -1);
    const on = (this.view?.orbit ?? -1) >= 0 && (this.view?.beamOn ?? false);
    this.orbitShown += (target - this.orbitShown) * Math.min(1, dt * 8);
    const g = this.orbitG;
    g.clear();
    if (!on || this.orbitShown < 0.02) return on ? this.orbitOffset() : { x: 0, y: 0 };
    const off = this.orbitOffset();
    const R = this.mix > 0.5 ? this.ringR(1) : this.ringR(0);
    const d = this.orbitShown;
    // the real orbit, off the design one
    g.circle(this.cx + off.x, this.cy + off.y, R).stroke({ width: 1.5, color: this.look.beamA, alpha: 0.15 + 0.35 * d });
    // a hint once it's well off: chevrons on the far side, pointing back to centre
    if (d > 0.3 && !this.drag) {
      const u = this.orbitDir();
      const t = (performance.now() / 900) % 1;
      const base = R + R * 0.28;
      for (let k = 0; k < 3; k++) {
        const r0 = base - ((k + t) / 3) * R * 0.22;
        const px = this.cx + u.x * r0, py = this.cy + u.y * r0;
        const s = R * 0.075;
        const nx = -u.y, ny = u.x;
        const a = (1 - Math.abs(((k + t) / 3) - 0.5) * 2) * 0.8 * Math.min(1, (d - 0.3) * 3);
        g.moveTo(px + nx * s + u.x * s, py + ny * s + u.y * s).lineTo(px, py).lineTo(px - nx * s + u.x * s, py - ny * s + u.y * s)
          .stroke({ width: 3, color: this.look.ringLine, alpha: a, cap: 'round', join: 'round' });
      }
    }
    return off;
  }

  /**
   * Drag anywhere over the ring to push the drifted orbit back: only motion toward centre
   * (against the drift) counts. A tap on the core still fires a bunch as before.
   */
  private initSteering(): void {
    const el = this.app.canvas;
    el.addEventListener('pointerdown', (e) => {
      if ((this.view?.orbit ?? -1) < 0) return;
      const dx = e.offsetX - this.cx, dy = e.offsetY - this.cy;
      const Ro = this.mix > 0.5 ? this.ringR(1) : this.ringR(0);
      if (dx * dx + dy * dy > (Ro * 1.35) ** 2) return;
      this.drag = { x: e.offsetX, y: e.offsetY, moved: 0 };
    }, { passive: true });
    el.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d) return;
      const mx = e.offsetX - d.x, my = e.offsetY - d.y;
      d.x = e.offsetX; d.y = e.offsetY;
      d.moved += Math.hypot(mx, my);
      if (d.moved < 8) return; // a tap, not a drag
      const u = this.orbitDir();
      const toward = -(mx * u.x + my * u.y);
      if (toward > 0) {
        const amt = toward / (this.coreR() * 0.9);
        this.orbitShown = Math.max(0, this.orbitShown - amt);
        this.onSteer(amt);
      }
    }, { passive: true });
    const end = () => { this.drag = null; };
    el.addEventListener('pointerup', end, { passive: true });
    el.addEventListener('pointercancel', end, { passive: true });
    el.addEventListener('pointerleave', end, { passive: true });
  }

  /** Radius of ring r on screen: the Booster shrinks into the middle as the Synchrotron appears. */
  ringR(r: number): number {
    return r === 0 ? this.R * (1 - 0.56 * this.mix) : this.R * (1.7 - 0.7 * this.mix);
  }

  ringAlpha(r: number): number {
    return r === 0 ? 1 : this.mix;
  }

  /** The core sits inside the Booster. */
  private coreR(): number {
    return this.ringR(0);
  }

  /** Where beams cross on the outermost ring: collisions happen here. */
  private ipPos(): { x: number; y: number; a: number } {
    return this.slotPos(this.mix > 0.5 ? RINGS[1].start : 0);
  }

  slotPos(i: number): { x: number; y: number; a: number } {
    const ri = Math.max(0, ringOf(i));
    const ring = RINGS[ri];
    const a = -Math.PI / 2 + ((i - ring.start) / ring.n) * Math.PI * 2;
    const R = this.ringR(ri);
    return { x: this.cx + Math.cos(a) * R, y: this.cy + Math.sin(a) * R, a };
  }

  /** Zoom out to reveal the Synchrotron (animated), or snap to it on load. */
  setRings(n: number, animate: boolean): void {
    this.mixTarget = n > 1 ? 1 : 0;
    if (!animate) { this.mix = this.mixTarget; this.layout(); }
  }

  private drawRing(v: RenderView): void {
    const g = this.ringG;
    g.clear();
    if (!this.mixInit) { this.mixInit = true; this.setRings(v.rings, false); }
    else if ((v.rings > 1 ? 1 : 0) !== this.mixTarget) this.setRings(v.rings, true);
    for (let r = 0; r < 2; r++) {
      const R = this.ringR(r);
      const al = this.ringAlpha(r);
      if (al <= 0.01) continue;
      // beam pipe
      g.circle(this.cx, this.cy, R).stroke({ width: Math.max(r ? 7 : 6, R * 0.06 * (r ? 0.7 : 1)), color: 0x121a3d, alpha: al });
      g.circle(this.cx, this.cy, R).stroke({ width: 1.5, color: r ? mixColor(this.look.ringLine, 0x7c5cff, 0.5) : this.look.ringLine, alpha: 0.55 * al });
      g.circle(this.cx, this.cy, R * 1.075).stroke({ width: 1, color: 0x2a3880, alpha: 0.5 * al });
      g.circle(this.cx, this.cy, R * 0.925).stroke({ width: 1, color: 0x2a3880, alpha: 0.5 * al });
    }
    // ticks round the outermost ring
    const Ro = this.mix > 0.5 ? this.ringR(1) : this.ringR(0);
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2;
      const r1 = Ro * 1.1, r2 = Ro * (k % 6 === 0 ? 1.16 : 1.13);
      g.moveTo(this.cx + Math.cos(a) * r1, this.cy + Math.sin(a) * r1).lineTo(this.cx + Math.cos(a) * r2, this.cy + Math.sin(a) * r2);
    }
    g.stroke({ width: 1, color: 0x3a4a9a, alpha: 0.5 });
    // transfer line: the Booster injects into the Synchrotron at the bottom
    if (this.mix > 0.01) {
      const y1 = this.cy + this.ringR(0), y2 = this.cy + this.ringR(1);
      g.moveTo(this.cx, y1).lineTo(this.cx, y2).stroke({ width: 3, color: 0x7c5cff, alpha: 0.5 * this.mix });
      g.moveTo(this.cx, y1).lineTo(this.cx, y2).stroke({ width: 1, color: 0xd0bfff, alpha: 0.9 * this.mix });
    }
    // interaction point marker
    const ip = this.ipPos();
    g.circle(ip.x, ip.y, Ro * 0.2 * (this.mix > 0.5 ? 0.6 : 1)).stroke({ width: 1, color: 0xc77dff, alpha: 0.35 });

    const heatHot = v.heatRatio > 1;
    const blink = Math.sin(performance.now() / 120) > 0;
    for (let i = 0; i < SLOTS; i++) {
      const node = this.slotNodes[i];
      const sl = v.slots[i];
      const ri = ringOf(i);
      const ringA = this.ringAlpha(ri);
      node.c.visible = ringA > 0.01;
      node.c.alpha = ringA;
      if (!node.c.visible) continue;
      const R = this.ringR(ri) * (ri === 0 ? 1 : 0.85);
      const p = this.slotPos(i);
      const quenched = !!sl && sl.q > v.simTime;
      const sel = v.selectedSlot === i;
      const key = `${sl?.t}|${sl?.l}|${quenched && blink}|${sel}|${R.toFixed(0)}|${v.slotStats[i]?.bonus.toFixed(2)}`;
      node.c.position.set(p.x, p.y);
      node.c.rotation = p.a + Math.PI / 2;
      node.label.rotation = -node.c.rotation; // keep level numbers upright all round the ring
      const w = R * 0.34, h = R * 0.15;
      node.c.hitArea = new Rectangle(-w * 0.6, -h * 1.4, w * 1.2, h * 2.8);
      if (node.key === key) continue;
      node.key = key;
      const gg = node.g;
      gg.clear();
      if (!sl) {
        gg.roundRect(-w / 2, -h / 2, w, h, h * 0.35).stroke({ width: 1, color: sel ? 0xffffff : 0x3a4a9a, alpha: sel ? 0.9 : 0.6 });
        gg.moveTo(-4, 0).lineTo(4, 0).moveTo(0, -4).lineTo(0, 4).stroke({ width: 1.5, color: this.look.ringLine, alpha: 0.7 });
        node.glow.visible = false;
        node.label.text = '';
        continue;
      }
      const def = COMP_BY_ID[sl.t];
      const col = quenched ? (blink ? 0xff2d2d : 0x661111) : def.color;
      gg.roundRect(-w / 2, -h / 2, w, h, h * 0.35).fill({ color: 0x0b1030, alpha: 0.95 });
      gg.roundRect(-w / 2, -h / 2, w, h, h * 0.35).stroke({ width: 2, color: col, alpha: 1 });
      // stripes hint at the component type
      if (sl.t === 'dipole') gg.rect(-w * 0.4, -h * 0.18, w * 0.8, h * 0.36).fill({ color: col, alpha: 0.35 });
      if (sl.t === 'quad') for (const s of [-1, 1]) gg.circle(s * w * 0.22, 0, h * 0.22).fill({ color: col, alpha: 0.45 });
      if (sl.t === 'rf') for (let k = -2; k <= 2; k++) gg.circle(k * w * 0.16, 0, h * 0.16).stroke({ width: 1.5, color: col, alpha: 0.7 });
      if (sl.t === 'cryo') gg.star(0, 0, 6, h * 0.36, h * 0.12).fill({ color: col, alpha: 0.55 });
      if (sl.t === 'detector') gg.circle(0, 0, h * 0.3).stroke({ width: 2, color: col, alpha: 0.8 });
      if (sel) gg.roundRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, h * 0.5).stroke({ width: 2, color: 0xffffff, alpha: 0.9 });
      if ((v.slotStats[i]?.bonus ?? 1) > 1.01) gg.circle(w / 2 - 3, -h / 2 + 3, 3).fill({ color: 0xffd43b });
      node.glow.visible = true;
      node.glow.tint = col;
      node.glow.alpha = quenched ? 0.9 : 0.35 + Math.min(0.4, sl.l / 60) + (heatHot ? 0.1 : 0);
      node.glow.scale.set((w * 1.4) / 128, (h * 3) / 128);
      node.label.text = R < 60 ? '' : `${sl.l}`; // too cramped to read on the mini ring
      node.label.style.fontSize = Math.max(9, h * 0.55);
      node.label.position.set(0, h * 0.95);
    }
    this.ringG.alpha = 1;
  }

  // ---------------------------------------------------------------- floaters

  private syncFloaters(v: RenderView): void {
    const isos = (Object.keys(ISOTOPES) as Iso[]).filter((k) => k !== 'p' && v.stocks[k] >= 1);
    const counts = isos.map((k) => Math.min(5, Math.ceil(Math.log10(1 + v.stocks[k]))));
    const key = isos.map((k, i) => k + counts[i]).join(',') + this.R.toFixed(0);
    if (key === this.floaterKey) return;
    this.floaterKey = key;
    for (const f of this.floaters) f.s.destroy();
    this.floaters = [];
    const max = this.quality === 'low' ? 8 : 18;
    let n = 0;
    isos.forEach((k, i) => {
      const iso = ISOTOPES[k];
      for (let j = 0; j < counts[i] && n < max; j++, n++) {
        const s = new Sprite(nucleusTex(iso.z, iso.n, 12));
        s.anchor.set(0.5);
        const scale = (this.R / 140) * 0.55;
        s.scale.set(scale);
        s.alpha = 0.95;
        this.nucleiLayer.addChild(s);
        this.floaters.push({ s, a: Math.random() * Math.PI * 2, r: 0.45 + Math.random() * 0.32, w: (0.15 + Math.random() * 0.25) * (Math.random() < 0.5 ? -1 : 1), bob: Math.random() * 6 });
      }
    });
  }

  // ---------------------------------------------------------------- fx

  private take(tex: Texture): Sprite {
    const s = this.pool.pop() ?? new Sprite();
    s.texture = tex;
    s.anchor.set(0.5);
    s.alpha = 1;
    s.rotation = 0;
    s.scale.set(1);
    s.tint = 0xffffff;
    s.blendMode = 'add';
    s.visible = true;
    this.fxLayer.addChild(s);
    return s;
  }

  private release(s: Sprite): void {
    s.visible = false;
    s.removeFromParent();
    if (this.pool.length < 400) this.pool.push(s);
    else s.destroy();
  }

  private particleCap(): number {
    return this.quality === 'low' ? 80 : this.quality === 'med' ? 220 : 380;
  }

  private add(p: Omit<Particle, 'life'>): void {
    if (this.particles.length >= this.particleCap()) { this.release(p.s); return; }
    this.particles.push({ ...p, life: 0 });
  }

  spark(x: number, y: number, color: number, n: number, speed = 220, life = 0.6): void {
    for (let i = 0; i < n; i++) {
      const s = this.take(streakTex());
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      s.position.set(x, y);
      s.rotation = a;
      s.tint = color;
      const sc = (this.R / 140) * (0.25 + Math.random() * 0.3);
      s.scale.set(sc);
      this.add({ s, max: life * (0.6 + Math.random() * 0.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.05, grow: 0, baseScale: sc, fade: true });
    }
  }

  flash(x: number, y: number, color: number, size: number, life = 0.35): void {
    if (this.calm) { size *= 0.55; life *= 1.6; }
    const s = this.take(glowTex());
    s.position.set(x, y);
    s.tint = color;
    const sc = size / 128;
    s.scale.set(sc);
    this.add({ s, max: life, vx: 0, vy: 0, drag: 1, grow: 1.2, baseScale: sc, fade: true });
  }

  ring(x: number, y: number, color: number, size: number, life = 0.6): void {
    const s = this.take(ringTex());
    s.position.set(x, y);
    s.tint = color;
    const sc = size / 256;
    s.scale.set(sc);
    this.add({ s, max: life, vx: 0, vy: 0, drag: 1, grow: 3.5, baseScale: sc, fade: true });
  }

  /** A fusion event at the interaction point; the product nucleus spirals into the core. */
  collision(color: number, product: Iso | null, big = false): void {
    const ip = this.ipPos();
    const R = this.R;
    this.flash(ip.x, ip.y, color, R * (big ? 0.9 : 0.55));
    this.flash(ip.x, ip.y, 0xffffff, R * 0.25, 0.2);
    this.spark(ip.x, ip.y, color, this.quality === 'low' ? 4 : big ? 16 : 8, R * 1.8);
    if (big) this.ring(ip.x, ip.y, color, R * 0.3, 0.5);
    if (product && this.quality !== 'low') {
      const iso = ISOTOPES[product];
      const s = this.take(nucleusTex(iso.z, iso.n, 12));
      s.blendMode = 'normal';
      const sc = (R / 140) * 0.6;
      s.scale.set(sc);
      const spin = Math.random() < 0.5 ? 1 : -1;
      const cx = this.cx, cy = this.cy;
      this.add({
        s, max: 1.0, vx: 0, vy: 0, drag: 1, grow: 0, baseScale: sc, fade: false,
        path: (p, t) => {
          const e = t * t * (3 - 2 * t);
          const a = -Math.PI / 2 + spin * e * 2.2;
          const r = R * (1 - e);
          p.s.position.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          p.s.scale.set(sc * (1 - 0.6 * e));
          p.s.alpha = t > 0.85 ? (1 - t) / 0.15 : 1;
        },
        onDone: () => { this.corePulse = Math.min(1, this.corePulse + 0.25); },
      });
    }
  }

  /** Big hit for a tapped bunch. */
  tapFx(onBeat: boolean, combo: number): void {
    if (this.view && !this.view.beamOn) this.shots.push(performance.now() / 1000);
    const col = onBeat ? (combo >= 10 ? 0xffd43b : 0x7cf2c8) : 0x8899cc;
    this.flash(this.cx, this.cy, col, this.R * (onBeat ? 1.4 : 0.9), 0.3);
    if (onBeat) this.ring(this.cx, this.cy, col, this.R * 0.5, 0.45);
    this.spark(this.cx, this.cy, col, onBeat ? 12 : 5, this.R * 2.2, 0.5);
    this.corePulse = 1;
    if (onBeat && combo >= 5) this.shake = Math.min(10, 2 + combo * 0.2);
  }

  /** Update a live popup in place (rapid taps add up instead of stacking). False once it has faded. */
  refreshPopup(p: Popup | null, text: string): boolean {
    if (!p || !this.popups.includes(p) || p.life > p.max * 0.55) return false;
    p.t.text = text;
    p.t.y = p.y0;
    p.life = Math.min(p.life, 0.05);
    return true;
  }

  popup(text: string, color: number, x?: number, y?: number, size = 15, life = 1.1): Popup {
    const t = this.textPool.pop() ?? new Text({ text: '', style: { fontFamily: '"Chakra Petch", system-ui, sans-serif', fontWeight: '800', fill: 0xffffff, stroke: { color: 0x05060f, width: 4 } } });
    t.text = text;
    t.style.fill = color;
    t.style.fontSize = size * Math.min(1, Math.max(0.6, this.R / 110)); // shrink with the mini ring
    t.anchor.set(0.5);
    t.visible = true;
    const ip = this.ipPos();
    t.position.set(x ?? ip.x + (Math.random() - 0.5) * 30, y ?? ip.y + 46); // inside the ring, clear of the HUD pills
    this.popupLayer.addChild(t);
    const p: Popup = { t, life: 0, max: life, vy: -34, y0: t.y };
    this.popups.push(p);
    return p;
  }

  quenchFx(slot: number): void {
    const p = this.slotPos(slot);
    this.flash(p.x, p.y, 0xff2d2d, this.R * 0.7, 0.6);
    this.spark(p.x, p.y, 0xff6b3d, 14, this.R * 1.5, 0.7);
    this.shake = 8;
  }

  slotFx(slot: number, color: number): void {
    const p = this.slotPos(slot);
    this.flash(p.x, p.y, color, this.R * 0.6, 0.4);
    this.ring(p.x, p.y, color, this.R * 0.15, 0.5);
    this.spark(p.x, p.y, color, 8, this.R, 0.5);
  }

  /** Celebration burst used for milestone level-ups. */
  burstFx(color: number): void {
    this.ring(this.cx, this.cy, color, this.R * 0.6, 0.7);
    this.spark(this.cx, this.cy, color, 18, this.R * 2.5, 0.8);
  }

  // ---------------------------------------------------------------- exotic

  spawnExotic(kind: ExoticKind): void {
    const st = EXOTIC_STYLE[kind];
    const root = new Container();
    const glow = new Sprite(glowTex());
    glow.anchor.set(0.5);
    glow.tint = st.color;
    glow.blendMode = 'add';
    glow.scale.set(0.9);
    const head = new Sprite(glowTex());
    head.anchor.set(0.5);
    head.tint = 0xffffff;
    head.blendMode = 'add';
    head.scale.set(0.55);
    // a badge, not a loose letter: coloured disc, bright rim, white glyph
    const badge = new Graphics().circle(0, 0, 16).fill({ color: st.color, alpha: 0.95 }).stroke({ color: 0xffffff, width: 2, alpha: 0.9 });
    const label = new Text({ text: st.label, style: { fontFamily: '"Chakra Petch", system-ui, sans-serif', fontSize: 17, fontWeight: '800', fill: 0xffffff, dropShadow: { color: 0x05060f, blur: 3, distance: 0, alpha: 0.8 } } });
    label.anchor.set(0.5);
    label.resolution = Math.max(2, window.devicePixelRatio || 1);
    root.addChild(glow, head, badge, label);
    root.eventMode = 'static';
    root.cursor = 'pointer';
    root.hitArea = new Circle(0, 0, 44);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const ex: Exotic = { root, kind, t: 0, dur: 8, y0: this.cy - this.R * 0.2 + (Math.random() - 0.5) * this.R, dir, caught: false };
    root.on('pointerdown', () => {
      if (ex.caught) return;
      ex.caught = true;
      const x = root.x, y = root.y;
      this.flash(x, y, st.color, 180, 0.5);
      this.ring(x, y, st.color, 60, 0.7);
      this.spark(x, y, st.color, 24, 300, 0.8);
      this.shake = 6;
      this.onExoticCatch(kind);
    });
    this.exoticLayer.addChild(root);
    this.exotics.push(ex);
  }

  // ---------------------------------------------------------------- cinematic

  /** Nucleons swirl in from the edges and fuse into the new element. */
  playDiscovery(z: number, n: number, color: number): Promise<void> {
    this.wake();
    return new Promise((resolve) => {
      const W = this.W, H = this.H;
      const cx = W / 2, cy = H * 0.42;
      const dim = new Graphics().rect(0, 0, W, H).fill({ color: 0x000000 });
      dim.alpha = 0;
      this.cine.addChild(dim);
      const parts: Sprite[] = [];
      const count = Math.min(z + n, 60);
      const zShown = Math.round((z / (z + n)) * count);
      for (let i = 0; i < count; i++) {
        const s = new Sprite(i < zShown ? nucleusTex(1, 0, 16) : nucleusTex(0, 1, 16));
        s.anchor.set(0.5);
        const a = Math.random() * Math.PI * 2;
        const r = Math.max(W, H) * (0.6 + Math.random() * 0.3);
        (s as Sprite & { a0: number; r0: number }).a0 = a;
        (s as Sprite & { a0: number; r0: number }).r0 = r;
        s.position.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        this.cine.addChild(s);
        parts.push(s);
      }
      const nuc = new Sprite(nucleusTex(z, n, 18));
      nuc.anchor.set(0.5);
      nuc.position.set(cx, cy);
      nuc.scale.set(0);
      this.cine.addChild(nuc);
      let t = 0;
      let fused = false;
      const tick = (tk: { deltaMS: number }) => {
        const dt = tk.deltaMS / 1000;
        t += dt;
        dim.alpha = Math.min(0.78, t * 2.5);
        const ft = Math.min(1, t / 1.5);
        const e = 1 - Math.pow(1 - ft, 3);
        for (const s of parts as (Sprite & { a0: number; r0: number })[]) {
          const a = s.a0 + e * 4.5;
          const r = s.r0 * (1 - e);
          s.position.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          s.scale.set(0.5 + 0.5 * (1 - e));
        }
        if (!fused && t >= 1.5) {
          fused = true;
          for (const s of parts) s.destroy();
          parts.length = 0; // destroyed sprites must not be touched again
          this.flashAt(cx, cy, color, 600);
          this.flashAt(cx, cy, 0xffffff, 260);
          this.ring(cx, cy, color, 120, 0.9);
          this.ring(cx, cy, 0xffffff, 60, 0.6);
          this.spark(cx, cy, color, 40, 520, 1.1);
          this.shake = 14;
          this.startShockwave(cx, cy);
        }
        if (fused) {
          const k = Math.min(1, (t - 1.5) / 0.35);
          const over = Math.sin(k * Math.PI) * 0.35;
          const target = Math.min(1.6, 140 / (nuc.texture.width || 140));
          nuc.scale.set(target * (k + over));
          nuc.rotation += dt * 0.4;
        }
        if (t >= 2.3) {
          this.app.ticker.remove(tick);
          resolve();
          // fade the stage overlay out behind the DOM card
          let f = 0;
          const out = (tk2: { deltaMS: number }) => {
            f += tk2.deltaMS / 1000;
            dim.alpha = 0.78 * (1 - f / 0.5);
            nuc.alpha = 1 - f / 0.5;
            if (f >= 0.5) {
              this.app.ticker.remove(out);
              dim.destroy();
              nuc.destroy();
            }
          };
          this.app.ticker.add(out);
        }
      };
      this.app.ticker.add(tick);
    });
  }

  private flashAt(x: number, y: number, color: number, size: number): void {
    const s = this.take(glowTex());
    s.removeFromParent();
    this.cine.addChild(s);
    s.position.set(x, y);
    s.tint = color;
    const sc = size / 128;
    s.scale.set(sc);
    this.particles.push({ s, life: 0, max: 0.8, vx: 0, vy: 0, drag: 1, grow: 1.5, baseScale: sc, fade: true });
  }

  private startShockwave(x: number, y: number): void {
    if (this.quality !== 'high') return;
    this.shock ??= new ShockwaveFilter({ center: { x, y }, amplitude: 22, wavelength: 140, speed: 700, brightness: 1.15, radius: -1 });
    this.shock.center = { x, y };
    this.shock.time = 0;
    this.shockT = 0;
    this.root.filters = [this.shock];
  }

  /** Core colour from the heaviest discovered element. */
  static coreColorFor(sym: string): number {
    const m: Record<string, number> = { H: 0xff5c8a, He: 0xffd166, C: 0x7cf2c8, N: 0x5cc8ff, O: 0xa78bff, Li: 0xff7ce6, B: 0xff9f5c, Be: 0x9cff7c };
    return m[sym] ?? 0xffffff;
  }

  get beatPeriod(): number { return BEAT; }
}

/** Linear blend of two 0xRRGGBB colours. */
function mixColor(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t) << sh;
  return ch(16) | ch(8) | ch(0);
}
