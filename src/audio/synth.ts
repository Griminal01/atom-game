/**
 * Procedural WebAudio: no audio files, nothing to license.
 * Everything routes through a master gain + gentle compressor.
 */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];

class Synth {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private humGain!: GainNode;
  private humFilter!: BiquadFilterNode;
  private humOsc: OscillatorNode[] = [];
  private lastTick = 0;
  sound = true;
  music = true;

  /** Must be called from a user gesture (browser autoplay rules). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sound ? 1 : 0;
    this.sfx.connect(this.master);

    // collider hum: detuned saws through a low-pass that opens with beam energy
    this.humFilter = ctx.createBiquadFilter();
    this.humFilter.type = 'lowpass';
    this.humFilter.frequency.value = 220;
    this.humFilter.Q.value = 6;
    this.humGain = ctx.createGain();
    this.humGain.gain.value = this.music ? 0.035 : 0;
    this.humFilter.connect(this.humGain).connect(this.master);
    for (const [f, type] of [[55, 'sawtooth'], [55.4, 'sawtooth'], [110.2, 'triangle']] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.connect(this.humFilter);
      o.start();
      this.humOsc.push(o);
    }
    // slow LFO wobble on the filter
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.13;
    lfoGain.gain.value = 60;
    lfo.connect(lfoGain).connect(this.humFilter.frequency);
    lfo.start();
  }

  setSound(on: boolean): void {
    this.sound = on;
    if (this.ctx) this.sfx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  }

  setMusic(on: boolean): void {
    this.music = on;
    if (this.ctx) this.humGain.gain.setTargetAtTime(on ? 0.035 : 0, this.ctx.currentTime, 0.3);
  }

  /** Beam energy in MeV pushes the hum brighter and higher. */
  setBeam(mev: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const k = Math.log10(1 + mev);
    this.humFilter.frequency.setTargetAtTime(180 + k * 260, t, 0.8);
    const base = 55 * Math.pow(2, Math.min(1, k / 4));
    this.humOsc[0].frequency.setTargetAtTime(base, t, 1);
    this.humOsc[1].frequency.setTargetAtTime(base * 1.007, t, 1);
    this.humOsc[2].frequency.setTargetAtTime(base * 2.004, t, 1);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, glide = 0): void {
    if (!this.ctx || !this.sound) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, freq: number, when = 0): void {
    if (!this.ctx || !this.sound) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 1.5;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t);
  }

  private note(semi: number, root = 523.25): number {
    return root * Math.pow(2, semi / 12);
  }

  /** Soft collision tick, rate-limited. */
  collision(pitch = 0): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTick < 0.07) return;
    this.lastTick = now;
    this.tone(1400 + pitch * 300 + Math.random() * 200, 0.05, 'sine', 0.025);
  }

  tap(onBeat: boolean, combo: number): void {
    if (onBeat) {
      const semi = PENTA[Math.min(PENTA.length - 1, combo % PENTA.length)];
      this.tone(this.note(semi, 392), 0.18, 'triangle', 0.12);
      this.tone(this.note(semi + 12, 392), 0.12, 'sine', 0.05, 0.02);
      if (combo > 0 && combo % 10 === 0) this.chord([0, 4, 7, 12], 0.5, 0.06);
    } else {
      this.tone(220, 0.09, 'triangle', 0.06, 0, 0.7);
    }
    this.noise(0.06, 0.08, 3000);
  }

  buy(): void {
    this.tone(880, 0.07, 'square', 0.03);
    this.tone(1320, 0.09, 'sine', 0.04, 0.03);
  }

  milestone(): void {
    this.chord([0, 7, 12, 16], 0.7, 0.07, 784);
  }

  denied(): void {
    this.tone(180, 0.12, 'sawtooth', 0.04, 0, 0.8);
  }

  chord(semis: number[], dur: number, vol: number, root = 523.25): void {
    semis.forEach((s, i) => this.tone(this.note(s, root), dur, 'triangle', vol, i * 0.06));
  }

  discovery(): void {
    // rising arpeggio, then a sustained major-ninth pad
    [0, 4, 7, 11, 14, 19].forEach((s, i) => this.tone(this.note(s, 261.63), 0.35, 'triangle', 0.09, i * 0.08));
    [0, 4, 7, 14].forEach((s) => this.tone(this.note(s, 261.63), 2.4, 'sine', 0.06, 0.55));
    this.noise(0.8, 0.12, 900, 1.45);
    this.tone(80, 0.9, 'sine', 0.3, 1.45, 0.4);
  }

  hoyle(grade: 'perfect' | 'good' | 'miss'): void {
    if (grade === 'perfect') this.chord([0, 4, 7, 11, 14], 0.9, 0.08, 659.25);
    else if (grade === 'good') this.chord([0, 7, 12], 0.5, 0.07, 523.25);
    else this.tone(200, 0.3, 'sawtooth', 0.05, 0, 0.6);
  }

  quench(): void {
    for (let i = 0; i < 3; i++) this.tone(740, 0.12, 'square', 0.05, i * 0.18);
    this.noise(0.6, 0.15, 400);
  }

  exotic(): void {
    [0, 7, 12, 19, 24].forEach((s, i) => this.tone(this.note(s, 880), 0.25, 'sine', 0.06, i * 0.04));
  }

  collapse(): void {
    this.tone(60, 3, 'sine', 0.4, 0, 0.3);
    this.noise(2.5, 0.25, 300);
    [0, 5, 7, 12, 17, 19, 24].forEach((s, i) => this.tone(this.note(s, 130.81), 1.6, 'triangle', 0.06, 1 + i * 0.12));
  }
}

export const synth = new Synth();
