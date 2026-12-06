import { useEffect, useRef, useState } from 'preact/hooks';
import { fmtNum, fmtTime } from '../core/format';
import { computeMods, DISCOVERIES } from '../core/rules';
import {
  aimStation, aimTau, chartBranchAt, chartedCells, hotHeat, hotMult, nextStation, NN_HIGH, NN_LOW,
} from '../core/sprocess';
import { featureOpen, RUNG, rungAt } from '../data/ladder';
import { ALL_CELLS, STATIONS, branchCells, captureShare, gameHalf, stationCells, type Station } from '../data/nuclides';
import { ELEMENT_BY_SYM } from '../data/elements';
import { STAR_BY_ID } from '../data/stars';
import { game } from '../game';
import { LockedTeaser } from './star';
import { Why } from './explain';
import { ChainsView } from './chains';

// chart frame: N across, Z up
const N0 = 25, N1 = 129, Z0 = 24.5, Z1 = 85.5;
const W = N1 - N0, H = Z1 - Z0;
const yOf = (z: number) => Z1 - z;
const MAGIC_N = [50, 82, 126];
const MAGIC_Z = [50, 82];
const LABEL = new Set(['Fe', 'Sr', 'Sn', 'Ba', 'Pb', 'Bi']);

/** The β-stability line, from the semi-empirical mass formula: Z ≈ A / (1.98 + 0.0155 A^⅔). */
function stableN(z: number): number {
  let a = 2 * z;
  for (let k = 0; k < 8; k++) a = z * (1.98 + 0.0155 * Math.pow(a, 2 / 3));
  return a - z;
}
const VALLEY = Array.from({ length: 62 }, (_, i) => 24 + i).map((z) => `${stableN(z).toFixed(2)},${yOf(z).toFixed(2)}`).join(' ');

/** The s-process staircase through every station: captures go right, β⁻ decays hop up-left. */
const PATH: [number, number][] = [];
for (const st of STATIONS) for (const [z, a] of stationCells(st)) PATH.push([a - z, yOf(z)]);
const PATH_STR = PATH.map(([x, y]) => `${x},${y}`).join(' ');
/** how many points of PATH belong to stations 0..i */
const PATH_END = STATIONS.map((_, i) => STATIONS.slice(0, i + 1).reduce((n, st) => n + st.k + 1, 0));

function heat(v: number, max: number): number {
  return v <= 1 ? 0 : Math.min(1, Math.log10(v) / Math.max(1, Math.log10(max)));
}

function cellFill(l: number): string {
  // deep blue → cyan → warm white as the abundance grows
  if (l <= 0) return 'rgba(92,225,255,0.10)';
  if (l < 0.6) return `rgba(92,225,255,${(0.25 + l).toFixed(2)})`;
  return `rgba(255,${Math.round(240 - (l - 0.6) * 120)},${Math.round(200 - (l - 0.6) * 300)},${(0.55 + l * 0.45).toFixed(2)})`;
}

/** The Chart tab: the s-process board, and once a supernova has happened, the decay chains. */
export function ChartPanel() {
  game.version.value;
  const s = game.s;
  const chains = featureOpen(s, 'chains');
  const view = chains ? game.chartView.value : 'chart';
  return (
    <>
      {chains && (
        <div class="seg lab-seg" style={{ marginBottom: '10px' }}>
          {([['chart', 'Neutron capture'], ['chains', 'Decay chains']] as const).map(([v, label]) => (
            <button key={v} class={view === v ? 'on' : ''} onClick={() => { game.chartView.value = v; }}>{label}</button>
          ))}
        </div>
      )}
      {view === 'chains' ? <ChainsView /> : <SChart />}
    </>
  );
}

function SChart() {
  game.version.value; // hook-state component: subscribe directly
  const s = game.s;
  const m = computeMods(s);
  const [zoom, setZoom] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const aim = aimStation(s, m);
  const next = nextStation(s);
  const built = s.channels.n13c > 0 || s.channels.n22ne > 0;
  const auto = m.autoAim && s.spro.auto;

  // zoomed in: keep the aim in view
  useEffect(() => {
    const el = box.current;
    if (!zoom || !el) return;
    const st = STATIONS[aim];
    const fx = (st.a + st.k - st.z - N0) / W, fy = yOf(st.z) / H;
    el.scrollLeft = fx * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = fy * el.scrollHeight - el.clientHeight / 2;
  }, [zoom, aim]);

  const vals = STATIONS.map((_, i) => s.spro.x[i] + s.spro.w[i]);
  const max = Math.max(10, ...vals);
  const front = vals.reduce((f, v, i) => (v > max * 1e-6 ? i : f), -1);
  const lit = Math.max(front, ...STATIONS.map((st, i) => (s.discovered.includes(st.sym) ? i : -1)));
  const goal = next >= 0 ? DISCOVERIES.find((d) => d.sym === STATIONS[next].sym) : DISCOVERIES.find((d) => d.sym === 'Po' && !s.discovered.includes('Po'));
  const used = game.rate.neutrons > 0 ? game.rate.used / game.rate.neutrons : 0;
  const seeds = s.metal + Math.max(0, s.stocks.fe56);
  const charted = chartedCells(s);

  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Chart of Nuclides<Why id="sprocess" /></h2>
          <div class="sub">The s-process: capture → right, β⁻ decay ↖ up a row</div>
        </div>
        <button class={`chip zoom-chip ${zoom ? 'on' : ''}`} onClick={() => setZoom(!zoom)} aria-pressed={zoom}>{zoom ? 'Fit' : 'Zoom'}</button>
      </div>

      <div class={`nuc-board ${zoom ? 'zoomed' : ''}`} ref={box}>
        <svg viewBox={`${N0} 0 ${W} ${H}`} style={{ width: zoom ? '280%' : '100%' }} role="img" aria-label={`Chart of nuclides: ${charted} isotopes charted, nuclei reach ${front >= 0 ? ELEMENT_BY_SYM[STATIONS[front].sym].name : 'nothing yet'}`}>
          <defs>
            <filter id="nglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.6" /></filter>
          </defs>
          {/* grid every 10 */}
          {Array.from({ length: 10 }, (_, i) => 30 + i * 10).map((n) => <line key={`gn${n}`} x1={n} y1={0} x2={n} y2={H} class="ng" />)}
          {Array.from({ length: 6 }, (_, i) => 30 + i * 10).map((z) => <line key={`gz${z}`} x1={N0} y1={yOf(z)} x2={N1} y2={yOf(z)} class="ng" />)}
          <polyline points={VALLEY} class="valley" />
          {MAGIC_N.map((n) => <g key={`mn${n}`}><line x1={n} y1={0} x2={n} y2={H} class="magic" /><text x={n > N1 - 8 ? n - 0.6 : n + 0.6} y={H - 1.2} class="ml" text-anchor={n > N1 - 8 ? 'end' : 'start'}>N={n}</text></g>)}
          {MAGIC_Z.map((z) => <g key={`mz${z}`}><line x1={N0} y1={yOf(z)} x2={N1} y2={yOf(z)} class="magic" /><text x={N0 + 1} y={yOf(z) - 0.6} class="ml">Z={z}</text></g>)}
          <polyline points={PATH_STR} class="spath" />
          {lit >= 0 && <polyline points={PATH.slice(0, PATH_END[lit]).map(([x, y]) => `${x},${y}`).join(' ')} class="spath lit" />}
          {front >= 0 && <polyline points={PATH.slice(0, PATH_END[front]).map(([x, y]) => `${x},${y}`).join(' ')} class="spath flow" />}
          {STATIONS.map((st, i) => <StationCells key={st.sym} st={st} i={i} l={heat(vals[i], max)} found={s.discovered.includes(st.sym)} />)}
          {STATIONS.map((st, i) => st.branch && s.spro.w[i] > 1 && (
            <circle key={`w${st.sym}`} cx={st.branch.a - st.z} cy={yOf(st.z)} r={0.5 + 1.2 * heat(s.spro.w[i], max)} class="parked" />
          ))}
          {STATIONS.map((st) => (LABEL.has(st.sym) || st === STATIONS[aim]) && (
            <text key={`l${st.sym}`} x={st.a - st.z - 1.2} y={yOf(st.z) + 0.7} class={`sl ${s.discovered.includes(st.sym) ? 'on' : ''}`} text-anchor="end">{st.sym}</text>
          ))}
          <circle cx={STATIONS[aim].a + STATIONS[aim].k - STATIONS[aim].z} cy={yOf(STATIONS[aim].z)} r={1.6} class="aim" />
          <text x={66} y={H - 1.2} class="ax" text-anchor="middle">neutrons N →</text>
          <text x={N0 + 1} y={2.4} class="ax">Z ↑</text>
        </svg>
      </div>

      <div class="stats">
        <div class={`stat-box ${built ? '' : 'warn'}`}><div class="k">Neutrons</div><div class="v num">{fmtNum(game.rate.neutrons)}/s</div></div>
        <div class={`stat-box ${built && used < 0.5 ? 'warn' : ''}`}><div class="k">Captured</div><div class="v num">{Math.round(used * 100)}%</div></div>
        <div class={`stat-box ${seeds < 1 ? 'bad' : ''}`}><div class="k">Seeds</div><div class="v num">{fmtNum(seeds)}</div></div>
        <div class="stat-box"><div class="k">Charted</div><div class="v num">{charted}/{ALL_CELLS}</div></div>
      </div>

      {!built ? <Intro /> : (
        <div class="stat-line">
          Aiming at <b>{ELEMENT_BY_SYM[STATIONS[aim].sym].name}</b>: {Math.round(aimTau(aim))} neutrons per iron seed.{' '}
          {auto ? 'The Exposure Controller moves the aim on after each discovery.' : next >= 0 && aim < next ? <span style={{ color: 'var(--amber)' }}>Already discovered: aim further up to reach {ELEMENT_BY_SYM[STATIONS[next].sym].name}.</span> : 'Tap an element below to aim.'}
          {' '}Chart bonus ×{fmtNum(Math.pow(1.01, charted), true)} energy.
        </div>
      )}

      <AimStrip aim={aim} next={next} auto={auto} />
      {goal && <GoalBar sym={goal.sym} threshold={goal.threshold} hint={goal.hint} />}
      <Density />
      <Branches />
      <HotCell />
    </>
  );
}

function StationCells({ st, i, l, found }: { st: Station; i: number; l: number; found: boolean }) {
  const s = game.s;
  const cells = stationCells(st);
  const bcells = (s.bmade[st.sym] ?? 0) >= chartBranchAt(st.sym) && found ? branchCells(st) : [];
  return (
    <g class={found ? 'st found' : 'st'} data-i={i}>
      {cells.map(([z, a], k) => {
        const last = k === cells.length - 1;
        const unstable = last && !(st.sym === 'Bi');
        return <rect key={a} x={a - z - 0.45} y={yOf(z) - 0.45} width={0.9} height={0.9} rx={unstable ? 0.45 : 0.12} style={{ fill: found ? cellFill(l) : 'none' }} class={unstable ? 'cell u' : 'cell'} />;
      })}
      {bcells.map(([z, a]) => <rect key={`b${a}`} x={a - z - 0.4} y={yOf(z) - 0.4} width={0.8} height={0.8} rx={0.1} class="cell br" />)}
    </g>
  );
}

function Intro() {
  return (
    <div class="nuc-intro">
      <b>Past the Iron Wall</b>
      <ol>
        <li>Build the <b>¹³C Pocket</b> in the Reactor. It makes free neutrons.</li>
        <li>Iron seeds catch them one by one: each capture is a step right on the chart. Hit an unstable isotope and it β⁻-decays up to the next element.</li>
        <li>Aim the exposure: the further up you aim, the more neutrons each seed gets.</li>
      </ol>
      <button class="btn" onClick={() => game.openTab('reactor')}>Go to the Reactor</button>
    </div>
  );
}

function AimStrip({ aim, next, auto }: { aim: number; next: number; auto: boolean }) {
  game.version.value; // hook component reading game state: subscribe directly
  const s = game.s;
  const open = featureOpen(s, 'autoaim');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector('.aimed') as HTMLElement | null;
    el?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [aim]);
  return (
    <div class="chips aim-strip" ref={ref} role="radiogroup" aria-label="Aim the neutron exposure">
      {open && <button class={`chip auto-chip ${auto ? 'on' : ''}`} role="switch" aria-checked={auto} onClick={() => game.setAutoAim(!auto)}>Auto</button>}
      {STATIONS.map((st, i) => {
        const found = s.discovered.includes(st.sym);
        const isNext = i === next;
        return (
          <button key={st.sym} role="radio" aria-checked={i === aim} class={`chip el-chip ${i === aim ? 'aimed' : ''} ${found ? 'found' : ''} ${isNext ? 'next' : ''}`}
            onClick={() => game.aimAt(i)} aria-label={`Aim at ${ELEMENT_BY_SYM[st.sym].name}${found ? ', discovered' : isNext ? ', next discovery' : ''}`}>
            <b>{st.sym}</b>{st.magic && <i class="mg" title={st.magic} />}
          </button>
        );
      })}
      {!open && Number.isFinite(rungAt(s, RUNG.autoaim)) && <span class="chip ghost">Auto: collapse {rungAt(s, RUNG.autoaim)}</span>}
    </div>
  );
}

function GoalBar({ sym, threshold, hint }: { sym: string; threshold: number; hint: string }) {
  const made = game.s.made[sym] ?? 0;
  const p = Math.min(1, made / threshold);
  return (
    <div class="stat-box nuc-goal">
      <div class="row"><span class="k grow">Next: {ELEMENT_BY_SYM[sym].name}</span><span class="num" style={{ fontSize: '12px' }}>{fmtNum(made)} / {fmtNum(threshold)}</span></div>
      <div class="bar"><i style={{ width: `${(p * 100).toFixed(1)}%` }} /></div>
      <div class="s">{hint}</div>
    </div>
  );
}

function Density() {
  const s = game.s;
  const nn = game.rate.nn;
  const p = (nn - NN_LOW) / (NN_HIGH - NN_LOW);
  const st = STAR_BY_ID[s.star];
  if (s.channels.n13c <= 0 && s.channels.n22ne <= 0) return null;
  return (
    <div class="stat-box nuc-dens">
      <div class="row"><span class="k grow">Neutron density</span><span class="num">10<sup>{nn.toFixed(1)}</sup> cm⁻³</span></div>
      <div class="dens"><span>¹³C slow</span><div class="bar"><i style={{ width: `${Math.max(3, Math.min(100, p * 100)).toFixed(0)}%` }} /></div><span>²²Ne dense</span></div>
      <div class="s">Denser neutrons push nuclei through the branch points before they decay. {st && <>Your {st.name.toLowerCase()}: {st.sp.note}</>}</div>
    </div>
  );
}

function Branches() {
  const s = game.s;
  const nn = Math.pow(10, game.rate.nn);
  const sealOpen = featureOpen(s, 'hotcell');
  const rows = STATIONS.map((st, i) => ({ st, i })).filter(({ st, i }) => st.branch && (s.discovered.includes(st.sym) || s.spro.w[i] > 0));
  if (!rows.length) return null;
  return (
    <div class="nuc-branches">
      <div class="lbl">Branch points{sealOpen && <Why id="hotcell" />}</div>
      {rows.map(({ st, i }) => {
        const b = st.branch!;
        const p = captureShare(b, nn);
        const w = s.spro.w[i];
        return (
          <div key={st.sym} class="br-row">
            <div class="br-iso"><b>{b.label}</b><span>{b.real}</span></div>
            <div class="grow">
              {b.noCapture ? <div class="br-split"><i class="d" style={{ width: '100%' }} /></div> : <div class="br-split"><i class="c" style={{ width: `${(p * 100).toFixed(0)}%` }} /><i class="d" style={{ width: `${((1 - p) * 100).toFixed(0)}%` }} /></div>}
              <div class="s">{b.noCapture ? 'α-decays back to lead' : `${Math.round(p * 100)}% capture · ${Math.round((1 - p) * 100)}% wait to decay`} · {fmtNum(w)} parked</div>
            </div>
            {sealOpen && <button class="btn sm" disabled={w < 1} onClick={() => game.seal(st.sym)}>Seal</button>}
          </div>
        );
      })}
      {!sealOpen && Number.isFinite(rungAt(s, RUNG.hotcell)) && <LockedTeaser rung={RUNG.hotcell} collapses={s.lab ? s.lab.main.collapses : s.collapses} at={rungAt(s, RUNG.hotcell)} />}
    </div>
  );
}

function HotCell() {
  const s = game.s;
  if (!featureOpen(s, 'hotcell')) return null;
  const m = computeMods(s);
  const h = hotHeat(s);
  const keys = Object.keys(s.hot);
  return (
    <div class="stat-box hot-cell">
      <div class="row"><span class="k grow">Hot Cell (RTG)</span><span class="num" style={{ color: 'var(--amber)' }}>×{fmtNum(hotMult(s, m), true)} energy</span></div>
      {keys.length ? keys.map((sym) => {
        const st = STATIONS.find((x) => x.sym === sym)!;
        const b = st.branch!;
        return <div key={sym} class="s">{b.label}: {fmtNum(s.hot[sym])} nuclei, half-life {fmtTime(gameHalf(b))} here. {b.note}</div>;
      }) : <div class="s">Empty. Seal parked isotopes from a branch point: short half-lives run hot and fade fast, long ones glow for days. It keeps heating through collapses.</div>}
      {h > 0 && <div class="s">Heat: {fmtNum(h)} MeV/s</div>}
    </div>
  );
}
