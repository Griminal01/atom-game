import { useEffect, useRef, useState } from 'preact/hooks';
import { updateState } from '../platform/update';
import { fmtEnergy, fmtNum, fmtTime } from '../core/format';
import { canCollapse, colliderStats, computeMods, photoShare, researchAvailable, stardustGain } from '../core/rules';
import { CHANNEL_BY_ID } from '../data/channels';
import { COMP_BY_ID, RINGS, ringOf } from '../data/components';
import { ELEMENT_BY_SYM } from '../data/elements';
import { RESEARCH } from '../data/research';
import { game, type Tab } from '../game';
import { ColliderPanel } from './collider';
import { CosmosPanel } from './cosmos';
import { IconAtom, IconBolt, IconChart, IconFlask, IconGear, IconQuark, IconRing, IconStar, IconTable, IconTrophy } from './icons';
import { LabPanel } from './lab';
import { Modals } from './modals';
import { ReactorPanel } from './reactor';
import { TablePanel } from './table';
import { ChartPanel } from './chart';
import { HoyleGame } from './hoyle';
import { LabBar } from './experiments';
import { pillsOpen, tabOpen, tutStep, TUT_DONE } from '../core/tutorial';
import { Why } from './explain';

export function App() {
  game.version.value; // re-render on every sim step
  const hud = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const sheetOn = tabOpen(game.s, 'reactor');

  useEffect(() => {
    const measure = () => {
      const top = hud.current?.getBoundingClientRect().bottom ?? 120;
      const sheetTop = sheet.current?.getBoundingClientRect().top ?? window.innerHeight - 24;
      document.documentElement.style.setProperty('--hud-bottom', `${Math.round(top)}px`);
      game.renderer.setLayout(top + 4, window.innerHeight - sheetTop + 4);
    };
    const ro = new ResizeObserver(measure);
    if (hud.current) ro.observe(hud.current);
    if (sheet.current) ro.observe(sheet.current);
    window.addEventListener('resize', measure);
    measure();
    // the sheet slides up when it first appears; follow it
    const t = setTimeout(measure, 450);
    return () => { ro.disconnect(); clearTimeout(t); window.removeEventListener('resize', measure); };
  }, [sheetOn]);

  return (
    <>
      <div class="hud" ref={hud}>
        <Hud />
        {game.s.lab ? <LabBar /> : ringAlert() ? <RingAlert /> : game.s.tut < TUT_DONE ? <Guide /> : <Goal />}
        {pillsOpen(game.s) && <Pills />}
      </div>
      <Toasts />
      {game.s.tut === 0 && <TapHint />}
      {sheetOn && <Sheet sheetRef={sheet} />}
      {game.hoyle.value && <HoyleGame />}
      <Modals />
    </>
  );
}

function Hud() {
  // reading updateState below makes this a signal component, which skips its parent's re-renders:
  // subscribe to the sim step too, or the energy total and rate freeze at their first values
  game.version.value;
  const s = game.s;
  return (
    <div class="hud-row">
      <button class={`icon-btn ${updateState.value === 'ready' ? 'has-update' : ''}`} aria-label={updateState.value === 'ready' ? 'Settings: update ready' : 'Settings'} onClick={() => game.showModal({ k: 'settings' })}>
        <IconGear />
      </button>
      <div class="energy">
        <div class="bolt"><IconBolt /></div>
        <div>
          <div class="val num">{fmtEnergy(s.energy)}</div>
          <div class="rate">+{fmtEnergy(Math.max(0, game.rate.energy))}/s</div>
        </div>
      </div>
      <div class="quarks" title="Quarks">
        <IconQuark />
        <span class="num">{s.quarks}</span>
      </div>
    </div>
  );
}

/**
 * A broken collider outranks every goal: a quenched magnet or an overheated ring can drop
 * income to nothing, and a new player has no other way to tell why.
 */
function ringAlert(): { slot: number | null; heat: number } | null {
  const s = game.s;
  if (!pillsOpen(s)) return null;
  const quenched = s.slots.findIndex((x) => !!x && x.q > s.time);
  const c = colliderStats(s, computeMods(s));
  if (quenched >= 0) return { slot: quenched, heat: c.ratio };
  if (c.ratio > 1.02) return { slot: null, heat: c.ratio };
  return null;
}

/** First empty slot on a ring that has been built, or -1 when every built ring is full. */
function freeSlot(): number {
  const s = game.s;
  for (let r = 0; r < Math.min(s.rings, RINGS.length); r++) {
    for (let i = RINGS[r].start; i < RINGS[r].start + RINGS[r].n; i++) if (!s.slots[i]) return i;
  }
  return -1;
}

function RingAlert() {
  const a = ringAlert();
  if (!a) return null;
  const s = game.s;
  const free = freeSlot();
  const go = () => {
    game.openTab('collider');
    // a quench: open that slot to vent it. Overheating: open a free slot, where Cryo is suggested
    const target = a.slot ?? free;
    if (target >= 0) {
      game.ringView.value = Math.max(0, ringOf(target));
      game.slot.value = target;
    }
    game.bump();
  };
  const name = a.slot !== null ? COMP_BY_ID[s.slots[a.slot]!.t].name : '';
  const n = a.slot !== null ? a.slot - RINGS[Math.max(0, ringOf(a.slot))].start + 1 : 0;
  return (
    <button class="goal alert" onClick={go}>
      <div class="tile">!</div>
      <div class="body" style={{ textAlign: 'left' }}>
        <div class="t">
          <span>{a.slot !== null ? `${name} quenched` : 'Ring overheating'}</span>
          <span class="num">Heat {Math.round(a.heat * 100)}%</span>
        </div>
        <div class="h">
          {a.slot !== null
            ? <>Slot {n} is offline and the beam suffers. <b>Tap to vent it ›</b></>
            : free >= 0 ? <>Parts lose output above 100%. <b>Add a Cryo plant ›</b></> : <>Parts lose output above 100%. <b>Upgrade or add Cryo, or move hot parts apart ›</b></>}
        </div>
      </div>
    </button>
  );
}

function Goal() {
  const g = game.goal();
  const s = game.s;
  if (!g) {
    const ready = canCollapse(s);
    return (
      <button class={`goal ${ready ? 'ready' : ''}`} onClick={() => { game.tab.value = 'cosmos'; game.bump(); }}>
        <div class="tile" style={{ borderStyle: 'solid', color: '#ffe8a3' }}>✦</div>
        <div class="body" style={{ textAlign: 'left' }}>
          <div class="t"><span>{ready ? 'Stellar Collapse ready' : 'Every element in reach found'}</span></div>
          <div class="h">{ready ? (s.collapses === 0 ? 'Trade this star for Stardust and unlock Cosmic Rays' : game.pastDustPeak() ? `+${fmtNum(stardustGain(s))} Stardust · past the peak rate, a good time` : `+${fmtNum(stardustGain(s))} Stardust ready`) : 'Keep building energy for a bigger Collapse'}</div>
        </div>
      </button>
    );
  }
  const el = ELEMENT_BY_SYM[g.sym];
  const p = Math.min(1, g.progress / g.threshold);
  // the advisor knows which reaction speeds this element up most, and how fast it's coming now
  const adv = game.advice.target === g.sym ? game.advice : undefined;
  const tip = adv?.goal && !game.channelLocked(adv.goal) ? CHANNEL_BY_ID[adv.goal] : undefined;
  const eta = adv?.baseGoal && adv.baseGoal > 0 ? (g.threshold - g.progress) / adv.baseGoal : Infinity;
  return (
    <button class="goal" onClick={() => (tip ? game.focusChannel(tip.id) : game.showModal({ k: 'codex', sym: g.sym }))}>
      <div class="tile" onClick={(e) => { e.stopPropagation(); game.showModal({ k: 'codex', sym: g.sym }); }}>{g.sym}</div>
      <div class="body" style={{ textAlign: 'left' }}>
        <div class="t">
          <span>Discover {el.name}</span>
          <span class="num" style={{ color: 'var(--mint)' }}>{fmtNum(g.progress)} / {fmtNum(g.threshold)}</span>
        </div>
        {tip ? <div class="h tip">Best step: level <b>{tip.name}</b> <span class="go">›</span></div> : <div class="h">{g.hint}</div>}
        <div class="bar-row">
          <div class="bar"><i style={{ width: `${p * 100}%` }} /></div>
          {isFinite(eta) && eta < 86400 * 30 && <span class="eta num">≈ {fmtTime(eta)}</span>}
        </div>
      </div>
    </button>
  );
}

/** The guided-start prompt that replaces the discovery goal for the first few minutes. */
function Guide() {
  const s = game.s;
  const st = tutStep(s);
  if (!st) return null;
  const p = Math.max(0, Math.min(1, st.progress(s)));
  return (
    <button class="goal guide" onClick={() => { if (st.tab && tabOpen(s, st.tab)) game.openTab(st.tab); }}>
      <div class="tile num">{s.tut + 1}</div>
      <div class="body" style={{ textAlign: 'left' }}>
        <div class="t"><span>{st.title}</span><span class="num step">{s.tut + 1}/{TUT_DONE}</span></div>
        <div class="h">{st.text}</div>
        {p > 0 && <div class="bar"><i style={{ width: `${p * 100}%` }} /></div>}
      </div>
    </button>
  );
}

function TapHint() {
  const r = game.renderer;
  const d = Math.round(r.R * 0.8);
  return (
    <div class="tap-hint" style={{ left: `${r.cx}px`, top: `${r.cy}px`, width: `${d}px`, height: `${d}px` }}>
      <i /><i class="b" />
      <span>TAP</span>
    </div>
  );
}

function Pills() {
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  return (
    <div class="pills">
      <span class="pill">Beam <b class="num">{c.beam < 1000 ? c.beam.toFixed(2) + ' MeV' : fmtEnergy(c.beam * 1e6)}</b></span>
      <span class="pill">Lumi <b class="num">×{fmtNum(c.lumi, true)}</b></span>
      <span class={`pill ${c.ratio > 1 ? 'hot' : ''}`}>Heat <b class="num">{Math.round(c.ratio * 100)}%</b></span>
      {photoShare(s, m) > 0.02 && <span class="pill hot">Iron core <b class="num">−{Math.round(photoShare(s, m) * 100)}%</b></span>}
      {s.combo > 0 && <span class="pill combo">Resonance <b class="num">×{(1 + s.combo * 0.02).toFixed(2)}</b><Why id="rhythm" /></span>}
      {s.buffs.filter((b) => b.until > s.time).map((b) => (
        <span class="pill buff" key={b.label}>{b.label} <b class="num">{fmtTime(b.until - s.time)}</b></span>
      ))}
    </div>
  );
}

function Toasts() {
  game.version.value;
  return (
    <div class="toasts">
      {game.toasts.value.map((t) => (
        <div class={`toast ${t.tap ? 'tappable' : ''}`} key={t.id} style={{ '--tc': t.color }}>
          {t.icon === 'trophy' && <span class="ti"><IconTrophy /></span>}
          <div class="grow" onClick={() => { t.tap?.(); game.toasts.value = game.toasts.value.filter((x) => x.id !== t.id); }}>
            <div class="t">{t.text}</div>
            {t.sub && <div class="s">{t.sub}</div>}
          </div>
          {t.action && (
            <button class="btn" onClick={() => { t.action!.fn(); game.toasts.value = game.toasts.value.filter((x) => x.id !== t.id); }}>
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

const TABS: { id: Tab; label: string; Icon: () => preact.JSX.Element }[] = [
  { id: 'reactor', label: 'Reactor', Icon: IconAtom },
  { id: 'collider', label: 'Collider', Icon: IconRing },
  { id: 'lab', label: 'Lab', Icon: IconFlask },
  { id: 'chart', label: 'Chart', Icon: IconChart },
  { id: 'table', label: 'Table', Icon: IconTable },
  { id: 'cosmos', label: 'Cosmos', Icon: IconStar },
];

/** Tap or swipe the handle to pull the panel up (more list) or down (more collider). */
function Grip() {
  const y0 = useRef<number | null>(null);
  const set = (big: boolean) => { if (game.sheetBig.value !== big) { game.sheetBig.value = big; game.bump(); } };
  return (
    <button
      class="grip"
      aria-label={game.sheetBig.value ? 'Shrink panel' : 'Expand panel'}
      onPointerDown={(e) => { y0.current = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerUp={(e) => {
        const d = y0.current === null ? 0 : e.clientY - y0.current;
        y0.current = null;
        if (d < -24) set(true);
        else if (d > 24) set(false);
        else set(!game.sheetBig.value);
      }}
    />
  );
}

function Sheet({ sheetRef }: { sheetRef: preact.RefObject<HTMLDivElement | null> }) {
  game.version.value; // signal-reading components only re-render on their own signals
  const tab = game.tab.value;
  const s = game.s;
  const content = useRef<HTMLDivElement>(null);
  const [lastTab, setLastTab] = useState(tab);
  if (lastTab !== tab) {
    setLastTab(tab);
    content.current?.scrollTo({ top: 0 });
  }
  const labDot = RESEARCH.some((r) => researchAvailable(s, r.id) && s.data >= r.cost);
  const cosmosDot = canCollapse(s);
  const fresh = game.newTabs.value;
  const tabs = TABS.filter((t) => tabOpen(s, t.id));
  return (
    <div class={`sheet ${game.sheetBig.value ? 'big' : ''}`} ref={sheetRef}>
      <Grip />
      <div class="content" ref={content}>
        {tab === 'reactor' && <ReactorPanel />}
        {tab === 'collider' && <ColliderPanel />}
        {tab === 'lab' && <LabPanel />}
        {tab === 'chart' && <ChartPanel />}
        {tab === 'table' && <TablePanel />}
        {tab === 'cosmos' && <CosmosPanel />}
      </div>
      {tabs.length > 1 && <nav class="tabs">
        {tabs.map(({ id, label, Icon }) => (
          <button key={id} class={`tab ${tab === id ? 'on' : ''} ${fresh.has(id) ? 'fresh' : ''}`} onClick={() => game.openTab(id)}>
            <Icon />
            {label}
            {(fresh.has(id) || (id === 'lab' && labDot) || (id === 'cosmos' && cosmosDot)) && tab !== id && <span class="dot" />}
          </button>
        ))}
      </nav>}
    </div>
  );
}
