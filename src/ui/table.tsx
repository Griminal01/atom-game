import { STAR_BY_ID } from '../data/stars';
import { useEffect, useRef, useState } from 'preact/hooks';
import { fmtEnergy, fmtNum, fmtTime } from '../core/format';
import { coreMass, nextDiscovery } from '../core/rules';
import { ACH_BONUS, ACH_BY_ID, ACH_CATS, ACHIEVEMENTS } from '../data/achievements';
import { CATEGORY_COLOR, ELEMENTS, type Category } from '../data/elements';
import { EXPERIMENTS } from '../core/experiments';
import { game } from '../game';
import { IconLock, IconTrophy } from './icons';
import { Guides } from './explain';

const LEGEND: [Category, string][] = [
  ['nonmetal', 'Non-metal'], ['noble', 'Noble gas'], ['alkali', 'Alkali'], ['alkaline', 'Alkaline earth'],
  ['metalloid', 'Metalloid'], ['halogen', 'Halogen'], ['transition', 'Transition'], ['post', 'Post-transition'],
  ['lanthanide', 'Lanthanide'], ['actinide', 'Actinide'],
];

export function TablePanel() {
  game.version.value;
  const page = game.awardsTab.value;
  const s = game.s;
  return (
    <>
      <div class="seg wide-seg" style={{ marginBottom: '12px' }}>
        <button class={page === 'table' ? 'on' : ''} onClick={() => { game.awardsTab.value = 'table'; }}>Elements</button>
        <button class={page === 'awards' ? 'on' : ''} onClick={() => { game.awardsTab.value = 'awards'; }}>
          Awards <span class="num" style={{ opacity: 0.7 }}>{s.achievements.length}/{ACHIEVEMENTS.length}</span>
        </button>
        <button class={page === 'stats' ? 'on' : ''} onClick={() => { game.awardsTab.value = 'stats'; }}>Stats</button>
        <button class={page === 'guides' ? 'on' : ''} onClick={() => { game.awardsTab.value = 'guides'; }}>Guides</button>
      </div>
      {page === 'table' && <Elements />}
      {page === 'awards' && <Awards />}
      {page === 'stats' && <Stats />}
      {page === 'guides' && <Guides />}
    </>
  );
}

function Elements() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const next = nextDiscovery(s)?.sym;
  const found = new Set(s.discovered);
  const [zoom, setZoom] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  // zooming in lands on the element you're working towards, not the left edge
  useEffect(() => {
    if (!zoom || !scroller.current) return;
    const el = scroller.current.querySelector<HTMLElement>('.el.next') ?? scroller.current.querySelector<HTMLElement>('.el.found:last-of-type');
    if (el) scroller.current.scrollLeft = el.offsetLeft - scroller.current.clientWidth / 2 + el.offsetWidth / 2;
  }, [zoom]);
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Periodic Table</h2>
          <div class="sub">Tap any element for its codex entry.</div>
        </div>
        <button class={`btn zoom-btn ${zoom ? 'on' : ''}`} onClick={() => setZoom(!zoom)} aria-pressed={zoom}>{zoom ? 'Fit' : 'Zoom'}</button>
      </div>
      <div class={`pt-scroll ${zoom ? 'zoomed' : ''}`} ref={scroller}>
      <div class="ptable">
        {ELEMENTS.map((e) => (
          <button
            key={e.z}
            class={`el ${found.has(e.sym) ? 'found' : ''} ${next === e.sym ? 'next' : ''}`}
            style={{ gridColumn: e.col, gridRow: e.row > 7 ? e.row + 1 : e.row, '--c': CATEGORY_COLOR[e.cat] }}
            onClick={() => game.showModal({ k: 'codex', sym: e.sym })}
          >
            {zoom && <small class="z">{e.z}</small>}
            {e.sym}
          </button>
        ))}
        <div class="spacer" style={{ gridRow: 8 }} />
      </div>
      </div>
      <div class="table-foot">
        <span class="num">{s.discovered.length} / 118 discovered</span>
        <span class="sub" style={{ color: 'var(--muted)', fontSize: '11px' }}>+15% energy each</span>
      </div>
      <div class="bar" style={{ height: '8px' }}><i style={{ width: `${(s.discovered.length / 118) * 100}%` }} /></div>
      <div class="legend">
        {LEGEND.map(([c, l]) => <span key={c}><i style={{ '--c': CATEGORY_COLOR[c] }} />{l}</span>)}
      </div>
    </>
  );
}

function Awards() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const [sel, setSel] = useState<string | null>(null);
  const got = new Set(s.achievements);
  const a = sel ? ACH_BY_ID[sel] : undefined;
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Achievements</h2>
          <div class="sub">Each one adds +{Math.round(ACH_BONUS * 100)}% energy, forever. They survive every collapse.</div>
        </div>
        <div class="ach-total num">+{Math.round(s.achievements.length * ACH_BONUS * 100)}%</div>
      </div>
      <div class="bar" style={{ height: '8px', marginBottom: '12px' }}><i style={{ width: `${(s.achievements.length / ACHIEVEMENTS.length) * 100}%`, background: 'linear-gradient(90deg, #ffbf1f, #ffe98a)', boxShadow: '0 0 10px rgba(255, 212, 59, 0.6)' }} /></div>
      {a && (
        <div class={`ach-detail ${got.has(a.id) ? 'got' : ''}`}>
          <div class="t"><b>{a.name}</b><span>{got.has(a.id) ? 'Earned' : 'Locked'}</span></div>
          <div class="d">{a.desc}</div>
          {a.fact && got.has(a.id) && <div class="f">{a.fact}</div>}
          {a.fact && !got.has(a.id) && <div class="f dim">Earn it to read the story behind it.</div>}
        </div>
      )}
      {ACH_CATS.map((c) => {
        const list = ACHIEVEMENTS.filter((x) => x.cat === c.id);
        const n = list.filter((x) => got.has(x.id)).length;
        return (
          <section key={c.id}>
            <div class="ach-cat"><b>{c.name}</b><span class="num">{n}/{list.length}</span></div>
            <div class="ach-grid">
              {list.map((x) => (
                <button key={x.id} class={`ach ${got.has(x.id) ? 'got' : ''} ${sel === x.id ? 'sel' : ''}`} onClick={() => setSel(sel === x.id ? null : x.id)}>
                  <span class="i">{got.has(x.id) ? <IconTrophy /> : <IconLock />}</span>
                  <span class="n">{x.name}</span>
                  <span class="d">{x.desc}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function Stats() {
  const s = game.s;
  const recruited = Object.values(s.scientists).filter((l) => l > 0).length;
  const rows: [string, string][][] = [
    [
      ['Time played', fmtTime(s.totalTime)],
      ['This star', fmtTime(s.time)],
      ['Energy now', `${fmtEnergy(game.rate.energy)}/s`],
      ['Energy this star', fmtEnergy(s.runEnergy)],
      ['Energy, all time', fmtEnergy(s.lifetimeEnergy)],
    ],
    [
      ['Elements discovered', `${s.discovered.length} / 118`],
      ['Reactions run', fmtNum(s.stats.reactions)],
      ['Iron core', `${coreMass(s).toFixed(2)} M☉`],
    ],
    [
      ['Stars collapsed', fmtNum(s.collapses)],
      ['Star burning now', `${STAR_BY_ID[s.star]?.name ?? '?'} (${STAR_BY_ID[s.star]?.cls ?? ''})`],
      ['Stardust earned', fmtNum(s.totalStardust)],
      ['Star perk levels', fmtNum(Object.values(s.perks).reduce((a, b) => a + b, 0))],
    ],
    [
      ['Bunches fired by hand', fmtNum(s.stats.taps)],
      ['Best resonance combo', `×${s.bestCombo}`],
      ['Perfect Hoyle resonances', fmtNum(s.stats.hoylePerfect)],
      ['Exotic particles caught', fmtNum(s.stats.exotics)],
      ['Magnet quenches', fmtNum(s.stats.quenches)],
    ],
    [
      ['Scientists recruited', fmtNum(recruited)],
      ['Papers published', fmtNum(s.papers)],
      ['Experiments completed', `${Object.keys(s.expDone).length} / ${EXPERIMENTS.length}`],
      ['Daily Experiments played', fmtNum(s.daily.history.length)],
      ['Achievements', `${s.achievements.length} / ${ACHIEVEMENTS.length}`],
    ],
  ];
  return (
    <>
      <div class="sec-h"><div><h2>Statistics</h2><div class="sub">Your lab notebook.</div></div></div>
      {rows.map((g, i) => (
        <div key={i} class="stat-group">
          {g.map(([k, v]) => <div key={k} class="stat-row"><span>{k}</span><b class="num">{v}</b></div>)}
        </div>
      ))}
    </>
  );
}
