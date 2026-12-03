import { useEffect, useRef, useState } from 'preact/hooks';
import { fmtEnergy, fmtNum, fmtTime } from '../core/format';
import { canCollapse, colliderStats, computeMods, researchAvailable } from '../core/rules';
import { ELEMENT_BY_SYM } from '../data/elements';
import { RESEARCH } from '../data/research';
import { game, type Tab } from '../game';
import { ColliderPanel } from './collider';
import { CosmosPanel } from './cosmos';
import { IconAtom, IconBolt, IconFlask, IconGear, IconQuark, IconRing, IconStar, IconTable } from './icons';
import { LabPanel } from './lab';
import { Modals } from './modals';
import { ReactorPanel } from './reactor';
import { TablePanel } from './table';
import { HoyleGame } from './hoyle';

export function App() {
  game.version.value; // re-render on every sim step
  const hud = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const measure = () => {
      const top = hud.current?.getBoundingClientRect().bottom ?? 120;
      const sheetTop = sheet.current?.getBoundingClientRect().top ?? window.innerHeight * 0.55;
      document.documentElement.style.setProperty('--hud-bottom', `${Math.round(top)}px`);
      game.renderer.setLayout(top + 4, window.innerHeight - sheetTop + 4);
    };
    const ro = new ResizeObserver(measure);
    if (hud.current) ro.observe(hud.current);
    if (sheet.current) ro.observe(sheet.current);
    window.addEventListener('resize', measure);
    measure();
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  return (
    <>
      <div class="hud" ref={hud}>
        <Hud />
        <Goal />
        <Pills />
      </div>
      <Toasts />
      <Sheet sheetRef={sheet} />
      {game.hoyle.value && <HoyleGame />}
      <Modals />
    </>
  );
}

function Hud() {
  const s = game.s;
  return (
    <div class="hud-row">
      <button class="icon-btn" aria-label="Settings" onClick={() => game.showModal({ k: 'settings' })}>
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
          <div class="h">{ready ? 'Trade this star for Stardust and unlock Cosmic Rays' : 'Keep building energy for a bigger Collapse'}</div>
        </div>
      </button>
    );
  }
  const el = ELEMENT_BY_SYM[g.sym];
  const p = Math.min(1, g.progress / g.threshold);
  return (
    <button class="goal" onClick={() => game.showModal({ k: 'codex', sym: g.sym })}>
      <div class="tile">{g.sym}</div>
      <div class="body" style={{ textAlign: 'left' }}>
        <div class="t">
          <span>Discover {el.name}</span>
          <span class="num" style={{ color: 'var(--mint)' }}>{fmtNum(g.progress)} / {fmtNum(g.threshold)}</span>
        </div>
        <div class="h">{g.hint}</div>
        <div class="bar"><i style={{ width: `${p * 100}%` }} /></div>
      </div>
    </button>
  );
}

function Pills() {
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  return (
    <div class="pills">
      <span class="pill">Beam <b class="num">{c.beam < 1000 ? c.beam.toFixed(2) + ' MeV' : fmtEnergy(c.beam * 1e6)}</b></span>
      <span class="pill">Lumi <b class="num">×{c.lumi.toFixed(1)}</b></span>
      <span class={`pill ${c.ratio > 1 ? 'hot' : ''}`}>Heat <b class="num">{Math.round(c.ratio * 100)}%</b></span>
      {s.combo > 0 && <span class="pill combo">Resonance <b class="num">×{(1 + s.combo * 0.02).toFixed(2)}</b></span>}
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
        <div class="toast" key={t.id} style={{ '--tc': t.color }}>
          <div class="grow">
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
  return (
    <div class={`sheet ${game.sheetBig.value ? 'big' : ''}`} ref={sheetRef}>
      <Grip />
      <div class="content" ref={content}>
        {tab === 'reactor' && <ReactorPanel />}
        {tab === 'collider' && <ColliderPanel />}
        {tab === 'lab' && <LabPanel />}
        {tab === 'table' && <TablePanel />}
        {tab === 'cosmos' && <CosmosPanel />}
      </div>
      <nav class="tabs">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} class={`tab ${tab === id ? 'on' : ''}`} onClick={() => { game.tab.value = id; game.pushView(); game.bump(); }}>
            <Icon />
            {label}
            {((id === 'lab' && labDot) || (id === 'cosmos' && cosmosDot)) && tab !== id && <span class="dot" />}
          </button>
        ))}
      </nav>
    </div>
  );
}
