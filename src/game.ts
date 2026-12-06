/**
 * Game controller: owns the state, runs the fixed-step sim, and turns sim
 * results into effects, sounds and UI notifications.
 */
import { signal } from '@preact/signals';
import { synth } from './audio/synth';
import { beatError } from './beat';
import * as A from './core/actions';
import { fmtEnergy, fmtNum, setNotation } from './core/format';
import { COMP_BY_ID } from './data/components';
import {
  canCollapse, channelUnlocked, stardustGain, colliderStats, computeMods, nextDiscovery, placeCostAt, upgradeCost,
  MILESTONE_EVERY,
} from './core/rules';
import { applyOffline, type OfflineReport } from './core/save';
import { step, type AutoReport } from './core/auto';
import { adviseBuys, adviseParts, buyByAdvice, planBuys, type Advice, type PartsAdvice, type Plan } from './core/advisor';
import * as Eng from './core/engineer';
import { type ExoticKind, type SimEvent, type TickResult } from './core/sim';
import { RESEARCH_BY_ID } from './data/research';
import { ACH_BONUS, ACH_BY_ID } from './data/achievements';
import { newGame, type GameState } from './core/state';
import { CHANNEL_BY_ID, CHANNELS, type ChannelId } from './data/channels';
import { ringOf, type CompType } from './data/components';
import { ELEMENT_BY_SYM } from './data/elements';
import { ISOTOPES, type Iso } from './data/isotopes';
import { haptic, setHaptics } from './platform/haptics';
import { loadGame, saveGame, wipeGame } from './platform/storage';
import { Renderer, type Popup } from './render/scene';
import { tabOpen, tutStep, TUT_DONE, TUT_STEPS, type TutTab } from './core/tutorial';
import * as St from './core/steering';
import * as Sp from './core/sprocess';
import { applyUpdate, initUpdates } from './platform/update';
import * as X from './core/experiments';
import { markExplained, pendingExplainers } from './core/explainers';
import type { LabResult } from './core/experiments';
import * as Nova from './core/supernova';
import { freezeFlood, type FloodResult } from './core/rprocess';

export type Tab = 'reactor' | 'collider' | 'lab' | 'chart' | 'table' | 'cosmos';

export type Modal =
  | { k: 'discovery'; sym: string; quarks: number }
  | { k: 'codex'; sym: string }
  | { k: 'offline'; rep: OfflineReport }
  | { k: 'settings' }
  | { k: 'intro'; page: number }
  | { k: 'collapse' }
  | { k: 'collapsed'; gain: number }
  | { k: 'labStart'; kind: 'exp' | 'daily'; id: string }
  | { k: 'labDone'; result: LabResult }
  | { k: 'explain'; id: string; beat: number }
  | { k: 'nova' }
  | { k: 'flood' }
  | { k: 'floodDone'; r: FloodResult };

export interface Toast { id: number; text: string; sub?: string; color?: string; action?: { label: string; fn: () => void }; icon?: 'trophy'; tap?: () => void }

const SIM_DT = 0.1;

const TAB_ORDER: TutTab[] = ['reactor', 'collider', 'lab', 'chart', 'table', 'cosmos'];
const TAB_LABEL: Record<TutTab, string> = { reactor: 'Reactor', collider: 'Collider', lab: 'Lab', chart: 'Chart of Nuclides', table: 'Periodic Table', cosmos: 'Cosmos' };
const TAB_BLURB: Record<TutTab, string> = {
  reactor: '',
  collider: 'Build and upgrade the ring itself.',
  lab: 'Spend Data on research.',
  chart: 'Catch neutrons and climb past iron.',
  table: 'Track every element you discover.',
  cosmos: 'Where stars end, and begin again.',
};
const AUTOSAVE_MS = 30_000;
const ADVICE_MS = 2000;

class Game {
  s: GameState = newGame();
  renderer = new Renderer();
  version = signal(0);
  tab = signal<Tab>('reactor');
  slot = signal<number | null>(null);
  moveFrom = signal<number | null>(null);
  /** bottom sheet pulled up to show more of the panel */
  sheetBig = signal(false);
  /** the reaction card expanded to full detail while cards are compact */
  cardOpen = signal<string | null>(null);
  /** which page the Table tab shows */
  awardsTab = signal<'table' | 'awards' | 'stats' | 'guides'>('table');
  /** which part of the Cosmos tab is showing, and of the Chart tab */
  cosmosView = signal<'stars' | 'remnants' | 'exp'>('stars');
  chartView = signal<'chart' | 'chains'>('chart');
  /** which ring the Collider panel shows (0 Booster, 1 Synchrotron) */
  ringView = signal(0);
  modal = signal<Modal | null>(null);
  toasts = signal<Toast[]>([]);
  private tapPop: Popup | null = null;
  private beatPop: Popup | null = null;
  private tapSum = 0;
  /** achievements earned during the guided start, announced when it ends */
  private heldAch = 0;
  hoyle = signal<null | { start: number }>(null);
  lastHoyleGrade = signal<string>('');
  /** tabs opened by the guided start that haven't been visited yet */
  newTabs = signal<Set<Tab>>(new Set());
  private lastTut = 0;
  private zoomHold = false;
  private openTabs = new Set<Tab>();

  /** smoothed rates for display */
  rate = Game.freshRate();

  private static freshRate() {
    return { energy: 0, data: 0, photo: 0, decay: 0, neutrons: 0, used: 0, feed: 0, nn: 8, heat: 0, reactions: {} as Partial<Record<ChannelId, number>>, util: {} as Partial<Record<ChannelId, number>> };
  }
  /** what one more level of each reaction is worth, refreshed every couple of seconds */
  advice: Advice = { base: 0, per: {} };
  private adviceAt = 0;
  /** Lab view to open on the next visit (a pointer from another tab) */
  labView: 'tree' | 'refine' | 'staff' | null = null;
  /** Stanisław Ulam's plan (Lv 5) */
  plan: Plan | null = null;
  /** what the next levels of each ring part are worth, refreshed while the Collider is open */
  parts: PartsAdvice = { base: 0, per: {} };
  private partsAt = 0;
  /** John Adams's last survey, and the ring layout it was made for */
  surveyed = signal<{ g: Eng.Suggestion | null; sig: string } | null>(null);
  /** Stardust a collapse would pay per minute of this run, and the best that rate has been */
  dust = { rate: 0, peak: 0, at: 0, runT: 0 };
  private acc = 0;
  private visAcc = 0;
  private popupE = 0;
  private popupT = 0;
  private lastSave = Date.now();
  private toastId = 0;
  private modalQueue: Modal[] = [];
  private cinematic = false;
  /** next time (performance.now) a first-time guide may show */
  private explainAt = 4000;
  private lastTap = 0;

  async start(host: HTMLElement): Promise<void> {
    const loaded = loadGame();
    if (loaded) this.s = loaded;
    const rep = loaded ? applyOffline(this.s) : null;
    synth.sound = this.s.settings.sound;
    synth.music = this.s.settings.music;
    setHaptics(this.s.settings.haptics);

    this.lastTut = this.s.tut;
    for (const t of TAB_ORDER) if (tabOpen(this.s, t)) this.openTabs.add(t);
    await this.renderer.init(host, this.s.settings.quality);
    this.applyMotion();
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => this.applyMotion());
    const r = this.renderer;
    r.onCoreTap = () => this.tapCore();
    r.onSteer = (a) => this.steer(a);
    r.onSlotTap = (i) => this.slotTapped(i);
    r.onExoticCatch = (k) => this.exoticCaught(k);
    r.onLowFps = () => {
      if (this.s.settings.quality === 'high') {
        this.s.settings.quality = 'med';
        this.toast('Graphics set to Medium for smoother play', 'Change it in Settings');
      }
    };
    r.app.ticker.add((t) => this.frame(t.deltaMS / 1000));

    if (rep && rep.result.energy > 0) this.showModal({ k: 'offline', rep });
    if (!this.s.seenIntro) this.showModal({ k: 'intro', page: 0 });
    if (this.s.flood) this.showModal({ k: 'flood' });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) saveGame(this.s);
      else {
        const back = applyOffline(this.s);
        if (back && back.result.energy > 0) this.showModal({ k: 'offline', rep: back });
        this.bump();
      }
    });
    window.addEventListener('pagehide', () => saveGame(this.s));
    initUpdates({
      save: () => saveGame(this.s),
      onReady: () => { this.toast('New version ready', 'Tap Update, or it updates itself next time you open the app', '#5ce1ff', { label: 'UPDATE', fn: applyUpdate }); this.bump(); },
    });
    // unlock audio on first interaction
    const unlock = () => { synth.unlock(); };
    window.addEventListener('pointerdown', unlock, { passive: true });
    this.bump();
  }

  bump(): void {
    setNotation(this.s.settings.notation);
    this.version.value++;
  }

  // ------------------------------------------------------------- loop

  private frame(dt: number): void {
    dt = Math.min(dt, 1);
    this.acc += dt;
    let steps = 0;
    while (this.acc >= SIM_DT && steps < 20) {
      this.acc -= SIM_DT;
      steps++;
      const res = step(this.s, SIM_DT);
      this.absorb(res);
      if (res.auto) this.autoFeedback(res.auto);
      // the main star keeps burning behind an experiment
      if (this.s.lab) step(this.s.lab.main, SIM_DT);
    }
    this.s.lastSeen = Date.now();
    if (this.s.lab) {
      this.s.lab.main.lastSeen = this.s.lastSeen;
      if (X.labStatus(this.s) !== 'running' && !this.cinematic) this.leaveLab();
    }
    if (steps > 0) {
      this.checkGuide();
      this.checkExplainers();
      this.pushView();
      this.bump();
    }
    // combo decays if you stop tapping
    if (this.s.combo > 0 && performance.now() - this.lastTap > 2200) {
      this.s.combo = 0;
    }
    if (Date.now() - this.lastSave > AUTOSAVE_MS) {
      this.lastSave = Date.now();
      saveGame(this.s);
    }
    if (Date.now() - this.dust.at > 1000) this.trackDust();
    if (this.tab.value === 'reactor' && Date.now() - this.adviceAt > ADVICE_MS) this.refreshAdvice();
    if (this.tab.value === 'collider' && Date.now() - this.partsAt > ADVICE_MS) this.refreshParts();
  }

  /** Advice comes from Stanisław Ulam: none until he joins. */
  private refreshAdvice(): void {
    this.adviceAt = Date.now();
    const lvl = computeMods(this.s).advisor;
    const a = lvl >= 1 ? adviseBuys(this.s) : { base: 0, per: {} };
    // the next-element step (★) comes at Lv 2
    this.advice = lvl >= 2 ? a : { ...a, goal: undefined, baseGoal: undefined, target: undefined };
    this.plan = lvl >= 5 ? planBuys(this.s, this.advice, this.s.settings.advisorAim) : null;
  }

  /** Ulam Lv 3: buy the best reaction (by his aim) again and again while the energy lasts. */
  buyBest(): void {
    const m = computeMods(this.s);
    if (m.advisor < 3) return;
    const n = buyByAdvice(this.s, this.advice, m.advisor >= 4 ? this.s.settings.advisorAim : 'energy', m.advisor < 5);
    if (!n) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    this.refreshAdvice();
    this.pushView();
    this.bump();
  }

  /** Ulam Lv 5: buy his plan, if it's affordable in full. */
  buyPlan(): void {
    const p = this.plan;
    if (!p || !p.ids.length || p.cost > this.s.energy) { synth.denied(); return; }
    for (const id of p.ids) A.buyChannel(this.s, id, 1);
    synth.buy();
    haptic.buy();
    this.refreshAdvice();
    this.pushView();
    this.bump();
  }

  private refreshParts(): void {
    this.partsAt = Date.now();
    this.parts = adviseParts(this.s, this.s.settings.buyMode);
  }

  /** The ring's layout (part types only), so a survey can tell when it's out of date. */
  layoutSig(): string {
    return this.s.slots.map((x) => x?.t[0] ?? '-').join('');
  }

  // ---------------------------------------------------------------- John Adams

  saveBlueprint(): void {
    Eng.recordBlueprint(this.s);
    synth.buy();
    this.toast('Blueprint saved', 'John Adams will rebuild this ring after each collapse.', '#74c0fc');
    this.bump();
  }

  toggleRebuild(): void {
    if (!Eng.setRebuild(this.s, !this.s.rebuild) && !this.s.rebuild && Eng.rebuildPlan(this.s).missing.length) { synth.denied(); return; }
    synth.buy();
    this.bump();
  }

  runSurvey(): void {
    this.surveyed.value = { g: Eng.survey(this.s), sig: this.layoutSig() };
    synth.buy();
    this.bump();
  }

  applySurvey(): void {
    const g = this.surveyed.value?.g;
    if (!g || !Eng.applySuggestion(this.s, g)) { synth.denied(); this.surveyed.value = null; this.bump(); return; }
    synth.buy();
    this.renderer.slotFx(g.from, 0x74c0fc);
    this.renderer.slotFx(g.to, 0x74c0fc);
    // look again straight away: the next move, if any, is ready to apply
    this.surveyed.value = { g: Eng.survey(this.s), sig: this.layoutSig() };
    this.partsAt = 0;
    this.pushView();
    this.bump();
  }

  optimise(): void {
    const n = Eng.optimise(this.s);
    this.surveyed.value = { g: null, sig: this.layoutSig() };
    if (n) { synth.buy(); this.toast('Ring optimised', `${n} move${n > 1 ? 's' : ''} made.`, '#74c0fc'); } else synth.denied();
    this.partsAt = 0;
    this.pushView();
    this.bump();
  }

  /** Upgrade every ring part in the current buy mode, best payback first, holding heat. */
  upgradeAll(): void {
    const n = A.upgradeAll(this.s, this.s.settings.buyMode);
    if (!n) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    this.partsAt = 0;
    this.pushView();
    this.bump();
  }

  private absorb(res: TickResult): void {
    const k = 0.12;
    this.rate.energy = this.rate.energy * (1 - k) + (res.energy / SIM_DT) * k;
    this.rate.data = this.rate.data * (1 - k) + (res.data / SIM_DT) * k;
    this.rate.photo = this.rate.photo * (1 - k) + (res.photo / SIM_DT) * k;
    this.rate.decay = this.rate.decay * (1 - k) + (res.decay / SIM_DT) * k;
    const sp = res.spro;
    this.rate.neutrons = this.rate.neutrons * (1 - k) + ((sp?.n ?? 0) / SIM_DT) * k;
    this.rate.used = this.rate.used * (1 - k) + ((sp?.used ?? 0) / SIM_DT) * k;
    this.rate.feed = this.rate.feed * (1 - k) + ((sp?.feed ?? 0) / SIM_DT) * k;
    this.rate.heat = this.rate.heat * (1 - k) + ((sp?.heat ?? 0) / SIM_DT) * k;
    if (sp && sp.n > 0) this.rate.nn = sp.nn;
    for (const c of CHANNELS) {
      const r = (res.reactions[c.id] ?? 0) / SIM_DT;
      this.rate.reactions[c.id] = (this.rate.reactions[c.id] ?? 0) * (1 - k) + r * k;
      if (res.util[c.id] !== undefined) this.rate.util[c.id] = res.util[c.id];
    }
    this.visualise(res);
    // a long-running save can earn a pile of achievements at once: announce them together
    const ach = res.events.filter((e) => e.k === 'achievement');
    if (ach.length > 2) {
      if (this.s.tut < TUT_DONE) this.heldAch += ach.length;
      else { synth.milestone(); this.achToast(ach.length); }
    }
    for (const e of res.events) if (ach.length <= 2 || e.k !== 'achievement') this.onEvent(e);
  }

  /** Sample sim reactions into a watchable stream of collisions. */
  private visualise(res: TickResult): void {
    const total = Object.values(res.reactions).reduce((a, b) => a + (b ?? 0), 0);
    this.popupE += res.energy;
    this.popupT += SIM_DT;
    if (total <= 0) return;
    const perSec = Math.min(7, 1.2 + Math.log2(1 + total / SIM_DT) * 0.6);
    this.visAcc += perSec * SIM_DT;
    while (this.visAcc >= 1) {
      this.visAcc -= 1;
      // pick a channel weighted by its energy share
      let pick: ChannelId = 'pp';
      let best = -1;
      for (const c of CHANNELS) {
        const n = res.reactions[c.id] ?? 0;
        if (n <= 0) continue;
        const w = Math.random() * n * Math.abs(c.q);
        if (w > best) { best = w; pick = c.id; }
      }
      const def = CHANNEL_BY_ID[pick];
      const out = Object.keys(def.outputs)[0] as Iso | undefined;
      this.renderer.collision(def.color, out ?? null, def.q > 10);
      synth.collision(Math.log10(1 + def.q));
    }
    if (this.popupT >= 0.9 && this.popupE > 0) {
      this.renderer.popup('+' + fmtEnergy(this.popupE), 0xfff3b0);
      this.popupE = 0;
      this.popupT = 0;
    }
  }

  private onEvent(e: SimEvent): void {
    switch (e.k) {
      case 'discovery':
        this.discovery(e.sym, e.quarks);
        break;
      case 'quench':
        this.renderer.quenchFx(e.slot);
        synth.quench();
        haptic.quench();
        if (!computeMods(this.s).autoVent) {
          this.toast(`Magnet quench in slot ${e.slot + 1}!`, 'Overheated superconductor. Vent it to bring it back.', '#ff6b6b', {
            label: 'VENT', fn: () => this.vent(e.slot),
          });
        }
        break;
      case 'hoyle':
        synth.exotic();
        this.toast('Hoyle resonance detected', 'Tune into the 7.65 MeV state for a burst of carbon', '#7cf2c8', {
          label: 'TUNE', fn: () => this.openHoyle(),
        });
        break;
      case 'exotic':
        this.renderer.spawnExotic(e.kind);
        break;
      case 'achievement': {
        const a = ACH_BY_ID[e.id];
        if (!a) break;
        // the guided start has enough to say; awards wait until it is over
        if (this.s.tut < TUT_DONE) { this.heldAch++; break; }
        synth.milestone();
        haptic.milestone();
        this.toast(a.name, `${a.desc} · energy +${Math.round(ACH_BONUS * 100)}%`, '#ffd43b', undefined, { icon: 'trophy', tap: () => this.openAwards() });
        break;
      }
      case 'ring':
        // hold the zoom-out until the discovery card is dismissed, so it is seen
        this.zoomHold = true;
        break;
      case 'freeze':
        // the flood froze out by itself (time ran out, or the Freeze-out Controller called it)
        this.floodFrozen(e.r);
        break;
      case 'unlock': {
        const d = CHANNEL_BY_ID[e.id];
        this.toast(`New reaction: ${d.name}`, d.eq, '#' + d.color.toString(16).padStart(6, '0'));
        break;
      }
    }
  }

  /** React to the guided start moving on: celebrate, and announce newly opened tabs. */
  private checkGuide(): void {
    const s = this.s;
    if (s.tut !== this.lastTut) {
      const done = TUT_STEPS.slice(this.lastTut, s.tut);
      this.lastTut = s.tut;
      if (done.some((d) => d.id === 'source')) {
        synth.milestone();
        haptic.milestone();
        this.renderer.burstFx(0x5ce1ff);
        this.toast('Beam on!', 'The Ion Source now fires bunches for you, even while you’re away. Tapping still helps.', '#5ce1ff');
      } else if (done.length) {
        synth.buy();
      }
      if (s.tut >= TUT_DONE && this.heldAch) { this.achToast(this.heldAch); this.heldAch = 0; }
    }
    for (const t of TAB_ORDER) {
      if (this.openTabs.has(t) || !tabOpen(s, t)) continue;
      this.openTabs.add(t);
      if (t === 'reactor') { this.tab.value = 'reactor'; continue; }
      this.newTabs.value = new Set([...this.newTabs.value, t]);
      this.toast(`${TAB_LABEL[t]} unlocked`, TAB_BLURB[t], '#b28dff');
    }
  }

  /** Aim the s-process exposure at a station on the Chart (-1 = follow the next discovery). */
  aimAt(i: number): void {
    this.s.spro.aim = i;
    this.s.spro.auto = i < 0;
    synth.buy();
    haptic.tap();
    this.bump();
  }

  /** Hand the aim to the Exposure Controller, or take it back. */
  setAutoAim(on: boolean): void {
    // switching off holds the aim where the controller had it, rather than following on
    if (!on) this.s.spro.aim = Sp.aimStation(this.s, computeMods(this.s));
    this.s.spro.auto = on;
    if (on) this.s.spro.aim = -1;
    this.bump();
  }

  /** Seal a branch point's parked isotopes into the Hot Cell. */
  seal(sym: string): void {
    const n = Sp.sealHot(this.s, sym);
    if (n <= 0) return;
    synth.milestone();
    haptic.milestone();
    this.toast('Sealed in the Hot Cell', `${fmtNum(n)} nuclei: their heat now boosts every run`, '#ffb14d');
    this.bump();
  }

  /** Switch tab from the bottom bar or a prompt. */
  openTab(t: Tab): void {
    this.tab.value = t;
    if (this.newTabs.value.has(t)) {
      const n = new Set(this.newTabs.value);
      n.delete(t);
      this.newTabs.value = n;
    }
    this.pushView();
    this.bump();
  }

  pushView(): void {
    const s = this.s;
    const m = computeMods(s);
    const c = colliderStats(s, m);
    const heaviest = [...s.discovered].sort((a, b) => ELEMENT_BY_SYM[b].z - ELEMENT_BY_SYM[a].z)[0];
    this.renderer.update({
      slots: s.slots,
      slotStats: c.slots,
      selectedSlot: this.tab.value === 'collider' ? this.slot.value : null,
      simTime: s.time,
      beam: c.beam,
      lumi: c.lumi,
      heatRatio: c.ratio,
      coreColor: Renderer.coreColorFor(heaviest),
      stocks: s.stocks,
      combo: s.combo,
      quality: s.settings.quality,
      beamOn: s.channels.source > 0,
      rings: this.zoomHold ? 1 : s.rings,
      star: s.star,
      orbit: St.steeringOpen(s) ? s.orbit : -1,
    });
    synth.setBeam(c.beam);
  }

  // ------------------------------------------------------------- active play

  /** Beam steering: a drag on the ring pulls the orbit back toward centre. */
  steer(amount: number): void {
    const before = this.s.orbit;
    St.steer(this.s, amount);
    if (before > 0.04 && this.s.orbit <= 0.04) { haptic.tap(); synth.tap(true, 0); }
  }

  setPid(p: Partial<St.Pid>, plant: St.Plant = 'beam'): void {
    St.setPid(this.s, p, plant);
    this.bump();
  }

  tapCore(): void {
    synth.unlock();
    const m = computeMods(this.s);
    const onBeat = beatError() <= m.comboWindowMs;
    const res = A.tapBunch(this.s, onBeat);
    this.lastTap = performance.now();
    this.renderer.tapFx(onBeat, this.s.combo);
    synth.tap(onBeat, this.s.combo);
    if (onBeat) haptic.beat(); else haptic.tap();
    const label = onBeat ? (this.s.combo >= 10 ? `RESONANCE ×${this.s.combo}` : `ON BEAT ×${this.s.combo}`) : 'off beat';
    // the beat only matters once the beam runs on its own; keep the first taps simple
    const r = this.renderer;
    if (this.s.channels.source > 0) {
      const col = onBeat ? 0x7cf2c8 : 0x8899cc;
      if (!(this.beatPop && this.beatPop.t.style.fill === col && r.refreshPopup(this.beatPop, label))) {
        this.beatPop = r.popup(label, col, r.cx, r.cy - r.R * 0.42, onBeat ? 17 : 13, 0.8);
      }
    }
    if (res.energy > 0) {
      // a burst of taps reads as one climbing number, not a pile of overlapping ones
      if (r.refreshPopup(this.tapPop, '+' + fmtEnergy(this.tapSum + res.energy))) this.tapSum += res.energy;
      else {
        this.tapSum = res.energy;
        this.tapPop = r.popup('+' + fmtEnergy(res.energy), 0xffe066, r.cx, r.cy + r.R * 0.1, 14, 0.9);
      }
    }
    this.bump();
  }

  openHoyle(): void {
    if (!this.s.hoylePending) {
      this.toast('The resonance faded…', 'Another will come along soon.');
      return;
    }
    this.hoyle.value = { start: performance.now() };
  }

  resolveHoyle(grade: A.HoyleGrade): void {
    this.hoyle.value = null;
    const c = A.resolveHoyle(this.s, grade);
    synth.hoyle(grade);
    this.lastHoyleGrade.value = grade;
    if (grade !== 'miss') {
      this.renderer.burstFx(0x7cf2c8);
      haptic.milestone();
    }
    this.renderer.popup(`${grade.toUpperCase()}! +${Math.round(c)} ¹²C`, grade === 'perfect' ? 0xffd43b : 0x7cf2c8, this.renderer.cx, this.renderer.cy, 20, 1.6);
    this.bump();
  }

  private exoticCaught(kind: ExoticKind): void {
    const r = A.catchExotic(this.s, kind);
    synth.exotic();
    haptic.milestone();
    this.toast(r.title, r.text, '#ffd43b');
    this.bump();
  }

  // ------------------------------------------------------------- purchases

  buyChannel(id: ChannelId): void {
    const before = this.s.channels[id];
    const n = A.buyChannel(this.s, id, this.s.settings.buyMode);
    if (n <= 0) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    const after = this.s.channels[id];
    if (Math.floor(after / MILESTONE_EVERY) > Math.floor(before / MILESTONE_EVERY)) {
      synth.milestone();
      haptic.milestone();
      this.renderer.burstFx(CHANNEL_BY_ID[id].color);
    }
    if (before === 0) this.renderer.burstFx(CHANNEL_BY_ID[id].color);
    this.bump();
  }

  place(slot: number, t: CompType): void {
    const lvl = A.placeComponent(this.s, slot, t, tutStep(this.s) ? 1 : this.s.settings.buyMode);
    if (!lvl) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    this.renderer.slotFx(slot, lvl >= 25 ? 0xffd43b : 0x9ad7ff);
    this.partsAt = 0;
    this.pushView();
    this.bump();
  }

  upgrade(slot: number): void {
    const from = this.s.slots[slot]?.l ?? 0;
    const n = A.upgradeComponent(this.s, slot, this.s.settings.buyMode);
    if (!n) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    const sl = this.s.slots[slot]!;
    const mile = Math.floor(sl.l / 25) > Math.floor(from / 25);
    this.renderer.slotFx(slot, mile ? 0xffd43b : 0x9ad7ff);
    // every 25 levels doubles a part: the slot flashes gold (no toast, which piled up with MAX and auto-upgrade)
    this.partsAt = 0;
    this.pushView();
    this.bump();
  }

  /** Sell the part in a slot (the UI asks to confirm first). */
  sell(slot: number): void {
    const t = this.s.slots[slot]?.t;
    const v = A.sellComponent(this.s, slot);
    if (!t || !v) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    this.renderer.slotFx(slot, 0xff8787);
    if (this.moveFrom.value === slot) this.moveFrom.value = null;
    this.toast(`Sold ${COMP_BY_ID[t].name}`, `+${fmtEnergy(v)} back`, '#ff8787');
    this.pushView();
    this.bump();
  }

  slotTapped(i: number): void {
    if (!tabOpen(this.s, 'collider')) return; // the guided start hasn't shown the Collider yet
    const sl = this.s.slots[i];
    if (sl && sl.q > this.s.time) { this.vent(i); return; }
    if (this.moveFrom.value !== null) {
      const from = this.moveFrom.value;
      this.moveFrom.value = null;
      if (A.moveComponent(this.s, from, i)) {
        synth.buy();
        this.renderer.slotFx(i, 0x9ad7ff);
        this.slot.value = i;
      }
    } else {
      this.slot.value = i;
    }
    this.ringView.value = Math.max(0, ringOf(i));
    this.openTab('collider');
  }

  vent(i: number): void {
    if (A.ventSlot(this.s, i)) {
      this.renderer.slotFx(i, 0x66e3ff);
      synth.buy();
      this.toasts.value = this.toasts.value.filter((t) => !t.text.includes(`slot ${i + 1}`));
      this.bump();
    }
  }

  research(id: string): void {
    if (!A.buyResearch(this.s, id)) { synth.denied(); return; }
    synth.milestone();
    haptic.milestone();
    this.renderer.burstFx(0xc77dff);
    this.bump();
  }

  /** Buy every affordable research node, cheapest first. */
  researchAll(): void {
    const got = A.buyAllResearch(this.s);
    if (!got.length) { synth.denied(); return; }
    synth.chord([0, 4, 7, 12], 0.6, 0.07);
    haptic.milestone();
    this.renderer.burstFx(0xc77dff);
    this.toast(`Researched ${got.length} node${got.length > 1 ? 's' : ''}`, got.map((id) => RESEARCH_BY_ID[id].name).slice(0, 4).join(', ') + (got.length > 4 ? '…' : ''), '#c77dff');
    this.bump();
  }

  refine(id: string, count: number): void {
    const n = A.buyRefinement(this.s, id, count);
    if (!n) { synth.denied(); return; }
    synth.buy();
    haptic.buy();
    this.bump();
  }

  publish(): void {
    const title = A.publishPaper(this.s);
    if (!title) { synth.denied(); return; }
    synth.discovery();
    haptic.milestone();
    this.renderer.burstFx(0xffd43b);
    this.toast('Paper published!', `“${title}” · +1 Quark, energy ×1.03 forever`, '#ffd43b');
    this.bump();
  }

  private autoFeedback(r: AutoReport): void {
    if (r.hoyle) {
      this.renderer.burstFx(0x7cf2c8);
      this.toasts.value = this.toasts.value.filter((t) => !t.text.startsWith('Hoyle'));
      this.renderer.popup('LOCK-IN: GOOD', 0x7cf2c8, this.renderer.cx, this.renderer.cy, 16, 1.2);
    }
    for (const id of r.researched) this.toast(`Grant approved: ${RESEARCH_BY_ID[id].name}`, RESEARCH_BY_ID[id].desc, '#ff8cc6');
    if (r.upgraded) for (let i = 0; i < Math.min(2, r.upgraded); i++) this.renderer.slotFx(Math.floor(Math.random() * this.s.slots.length), 0xff8cc6);
    if (r.placed) { this.pushView(); this.partsAt = 0; }
    if (r.rebuilt) this.toast('Ring rebuilt', 'John Adams has every blueprint part back in place.', '#74c0fc');
  }

  recruit(id: string): void {
    if (!A.recruitScientist(this.s, id)) { synth.denied(); return; }
    this.adviceAt = 0;
    synth.discovery();
    haptic.milestone();
    this.bump();
  }

  levelScientist(id: string): void {
    if (!A.levelScientist(this.s, id)) { synth.denied(); return; }
    this.adviceAt = 0;
    synth.milestone();
    this.bump();
  }

  buyPerk(id: string): void {
    if (!A.buyPerk(this.s, id)) { synth.denied(); return; }
    synth.milestone();
    haptic.milestone();
    this.renderer.burstFx(0xffe8a3);
    this.bump();
  }

  async collapse(nextStar?: string): Promise<void> {
    const gain = A.collapse(this.s, nextStar);
    if (!gain) return;
    this.modal.value = null;
    // the old run's income would otherwise linger in the HUD for several seconds
    this.rate = Game.freshRate();
    this.slot.value = null;
    this.moveFrom.value = null;
    synth.collapse();
    haptic.discovery();
    this.renderer.burstFx(0xffe8a3);
    await this.renderer.playDiscovery(26, 30, 0xffe8a3);
    saveGame(this.s);
    this.pushView();
    this.showModal({ k: 'collapsed', gain });
    this.bump();
  }

  // ------------------------------------------------------------- Phase 4: supernova

  /** Remnant Mass, the remnant and the flood: the second prestige layer. */
  async supernova(nextStar?: string): Promise<void> {
    const r = Nova.supernova(this.s, nextStar);
    if (!r) { synth.denied(); return; }
    this.modal.value = null;
    this.rate = Game.freshRate();
    this.slot.value = null;
    this.moveFrom.value = null;
    synth.collapse();
    haptic.discovery();
    this.cinematic = true;
    try {
      this.renderer.burstFx(0xffffff);
      await Promise.race([this.renderer.playDiscovery(26, 30, r.remnant.k === 'ns' ? 0x74c0fc : 0x9775fa), new Promise((ok) => setTimeout(ok, 4000))]);
      this.renderer.burstFx(r.remnant.k === 'ns' ? 0x74c0fc : 0x9775fa);
    } catch (err) {
      console.error(err);
    } finally {
      this.cinematic = false;
    }
    saveGame(this.s);
    this.pushView();
    this.modal.value = { k: 'flood' };
    this.bump();
  }

  /** The core bounces: the flood starts on screen. */
  startFlood(): void {
    if (!this.s.flood || this.s.flood.on) return;
    this.s.flood.on = true;
    synth.milestone();
    haptic.milestone();
    this.bump();
  }

  /** The player calls freeze-out. */
  freeze(): void {
    const r = freezeFlood(this.s);
    if (!r) return;
    this.floodFrozen(r);
  }

  private floodFrozen(r: FloodResult): void {
    synth.discovery();
    haptic.discovery();
    this.renderer.burstFx(0xb2f25c);
    saveGame(this.s);
    if (this.modal.value?.k === 'flood') this.modal.value = { k: 'floodDone', r };
    else this.showModal({ k: 'floodDone', r });
    this.bump();
  }

  buyRPerk(id: string): void {
    if (!Nova.buyRPerk(this.s, id)) { synth.denied(); return; }
    synth.milestone();
    haptic.milestone();
    this.renderer.burstFx(0x9fc3ff);
    this.bump();
  }

  setOkloReserve(v: number): void {
    this.s.oklo.reserve = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
    this.bump();
  }

  // ------------------------------------------------------------- experiments

  startLab(kind: 'exp' | 'daily', id: string): void {
    const next = kind === 'exp' ? X.startExperiment(this.s, id) : X.startDaily(this.s);
    if (!next) { synth.denied(); return; }
    this.modal.value = null;
    this.swapState(next);
    synth.collapse();
    haptic.discovery();
    this.renderer.burstFx(0x7cf2c8);
    const name = kind === 'exp' ? X.EXPERIMENT_BY_ID[id].name : 'Daily Experiment';
    this.toast(`${name} started`, 'Your main star keeps burning in the background', '#7cf2c8');
  }

  /** Close the sandbox (goal reached, time up, or the player left). */
  leaveLab(): void {
    const out = X.endLab(this.s);
    if (!out) return;
    this.modal.value = null;
    this.swapState(out.main);
    this.showModal({ k: 'labDone', result: out.result });
    if (out.result.status === 'won' || out.result.status === 'done') { synth.discovery(); haptic.discovery(); }
  }

  private swapState(next: GameState): void {
    this.s = next;
    this.resetView();
    this.openTab('reactor');
    saveGame(this.s);
    this.pushView();
    this.bump();
  }

  /**
   * A different run is on screen (collapse, experiment, import): drop the old run's smoothed
   * rates, selection and ring count, and take its open tabs as given rather than announcing them.
   */
  private resetView(): void {
    this.rate = Game.freshRate();
    this.slot.value = null;
    this.moveFrom.value = null;
    this.renderer.setRings(this.s.rings, false);
    for (const t of TAB_ORDER) if (tabOpen(this.s, t)) this.openTabs.add(t);
  }

  // ------------------------------------------------------------- discovery & modals

  private async discovery(sym: string, quarks: number): Promise<void> {
    const el = ELEMENT_BY_SYM[sym];
    const isoKey = (Object.keys(ISOTOPES) as Iso[]).find((k) => ISOTOPES[k].el === sym && k !== 'd' && k !== 'he3');
    // past iron the elements have no stock isotope: draw the nucleus from the element's mass number
    const iso = isoKey ? ISOTOPES[isoKey] : { n: Math.max(0, Math.round(parseFloat(el.mass.replace(/[()]/g, ''))) - el.z) };
    synth.discovery();
    haptic.discovery();
    saveGame(this.s);
    this.cinematic = true;
    try {
      // never let a stalled animation hold the discovery card (and the modal queue) hostage
      await Promise.race([
        this.renderer.playDiscovery(el.z, iso.n, Renderer.coreColorFor(sym)),
        new Promise((r) => setTimeout(r, 4000)),
      ]);
    } catch (err) {
      console.error(err);
    } finally {
      this.cinematic = false;
    }
    this.showModal({ k: 'discovery', sym, quarks });
  }

  showModal(m: Modal): void {
    if (this.modal.value || this.cinematic) this.modalQueue.push(m);
    else this.modal.value = m;
  }

  closeModal(): void {
    const m = this.modal.value;
    if (m?.k === 'intro') { this.s.seenIntro = true; saveGame(this.s); }
    this.modal.value = this.modalQueue.shift() ?? null;
    this.explainAt = Math.max(this.explainAt, performance.now() + 2500); // a breath between pop-ups
    if (!this.modal.value && this.zoomHold) this.revealSynchrotron();
  }

  /** The camera pulls back: the old ring becomes the Booster inside a new Synchrotron. */
  private revealSynchrotron(): void {
    this.zoomHold = false;
    this.ringView.value = 1;
    this.pushView();
    synth.milestone();
    haptic.discovery();
    setTimeout(() => {
      this.renderer.burstFx(0x7c5cff);
      this.renderer.popup('SYNCHROTRON ONLINE', 0xd0bfff, this.renderer.cx, this.renderer.cy - this.renderer.R * 0.2, 22, 2.8);
      this.toast('Synchrotron online', 'Your ring is now the Booster. It feeds a 16-slot Synchrotron that multiplies beam energy and luminosity.', '#b28dff', {
        label: 'BUILD', fn: () => { this.openTab('collider'); },
      });
    }, 1200);
  }

  private openAwards(): void { this.awardsTab.value = 'awards'; this.openTab('table'); }
  openGuides(): void { this.awardsTab.value = 'guides'; this.openTab('table'); }

  /** Play a "How it works" guide (and count it as seen). */
  explain(id: string): void {
    markExplained(this.s, [id]);
    if (this.modal.value?.k === 'explain') this.modal.value = { k: 'explain', id, beat: 0 };
    else this.showModal({ k: 'explain', id, beat: 0 });
    synth.buy();
    this.bump();
  }

  /**
   * Show a guide the first time its mechanic turns up, once nothing else is on screen.
   * An older save arriving with a backlog gets one toast pointing at the library instead
   * of a string of guides back to back.
   */
  private checkExplainers(): void {
    const now = performance.now();
    if (now < this.explainAt) return;
    this.explainAt = now + 1000;
    if (this.modal.value || this.modalQueue.length || this.cinematic || this.hoyle.value) return;
    const due = pendingExplainers(this.s);
    if (!due.length) return;
    if (due.length >= 3) {
      markExplained(this.s, due.map((e) => e.id));
      this.toast(`${due.length} new guides`, 'Animated explainers for the physics you’ve unlocked, in Table › Guides', '#5ce1ff', { label: 'OPEN', fn: () => this.openGuides() });
      return;
    }
    this.explain(due[0].id);
  }

  private achToast(n: number): void {
    this.toast(`${n} achievements earned`, `Energy +${Math.round(n * ACH_BONUS * 100)}% forever · tap to see`, '#ffd43b', undefined, { icon: 'trophy', tap: () => this.openAwards() });
  }

  toast(text: string, sub?: string, color?: string, action?: Toast['action'], opt: Pick<Toast, 'icon' | 'tap'> = {}): void {
    const id = ++this.toastId;
    // two at a time: a third would bury the ring. Keep any that still need a tap (vent, tune).
    const cur = this.toasts.value;
    const keep = cur.length < 2 ? cur : [...cur.filter((t) => t.action), ...cur.filter((t) => !t.action)].slice(0, 1);
    this.toasts.value = [...keep, { id, text, sub, color, action, ...opt }];
    setTimeout(() => { this.toasts.value = this.toasts.value.filter((t) => t.id !== id); }, action ? 9000 : 4200);
  }

  // ------------------------------------------------------------- settings

  private trackDust(): void {
    const s = this.s.lab ? this.s.lab.main : this.s;
    const d = this.dust;
    d.at = Date.now();
    if (s.time < d.runT) { d.peak = 0; d.rate = 0; } // a new star: start over
    d.runT = s.time;
    if (!canCollapse(s)) { d.rate = 0; return; }
    d.rate = stardustGain(s) / Math.max(1, s.time / 60);
    d.peak = Math.max(d.peak, d.rate);
  }

  /** True once collapsing now earns noticeably less per minute than it did at its best. */
  pastDustPeak(): boolean {
    const d = this.dust;
    return d.peak > 0 && d.rate < d.peak * 0.85 && this.s.time > 300;
  }

  /** Jump to a reaction card: open the Reactor, unfold its section, scroll to it and flash it. */
  focusChannel(id: ChannelId): void {
    this.openTab('reactor');
    const era = CHANNEL_BY_ID[id].era;
    if (this.s.settings.fold.includes(era)) this.setSetting('fold', this.s.settings.fold.filter((x) => x !== era));
    this.sheetBig.value = true;
    this.bump();
    setTimeout(() => {
      const el = document.getElementById(`ch-${id}`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }, 80);
  }

  /** Whether calm effects are on, from the setting or, on 'auto', the phone's accessibility setting. */
  /** Compact reaction cards: after the guided start, unless the player asked for detail. */
  compactCards(): boolean {
    return this.s.settings.cards === 'compact' && this.s.tut >= TUT_DONE;
  }

  toggleCard(id: string): void {
    this.cardOpen.value = this.cardOpen.value === id ? null : id;
    this.bump();
  }

  calmMotion(): boolean {
    const r = this.s.settings.reduceMotion;
    return r === 'on' || (r !== 'off' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  private applyMotion(): void {
    const calm = this.calmMotion();
    this.renderer.calm = calm;
    document.documentElement.classList.toggle('calm', calm);
  }

  setSetting<K extends keyof GameState['settings']>(k: K, v: GameState['settings'][K]): void {
    this.s.settings[k] = v;
    if (k === 'sound') synth.setSound(v as boolean);
    if (k === 'music') synth.setMusic(v as boolean);
    if (k === 'haptics') setHaptics(v as boolean);
    if (k === 'quality') this.pushView();
    if (k === 'buyMode') this.partsAt = 0;
    if (k === 'advisorAim') this.adviceAt = 0;
    if (k === 'reduceMotion') this.applyMotion();
    saveGame(this.s);
    this.bump();
  }

  importSave(state: GameState): void {
    this.s = state;
    this.s.lastSeen = Date.now();
    this.resetView();
    saveGame(this.s);
    this.pushView();
    this.bump();
  }

  hardReset(): void {
    wipeGame();
    this.s = newGame();
    saveGame(this.s);
    location.reload();
  }

  save(): void {
    saveGame(this.s);
  }

  // ------------------------------------------------------------- helpers for UI

  goal(): { sym: string; hint: string; progress: number; threshold: number } | null {
    const d = nextDiscovery(this.s);
    if (!d) return null;
    return { sym: d.sym, hint: d.hint, progress: this.s.made[d.sym] ?? 0, threshold: d.threshold };
  }

  channelLocked(id: ChannelId): boolean {
    return !channelUnlocked(this.s, id, computeMods(this.s));
  }

  placeCost(t: CompType, slot: number, lvl = 1): number { return placeCostAt(this.s, t, computeMods(this.s), Math.max(0, ringOf(slot)), lvl); }
  upgradeCost(slot: number, n = 1): number { return upgradeCost(this.s, slot, undefined, n); }
}

export const game = new Game();
// debug handle for testing in the browser console
(window as unknown as { game: Game }).game = game;
