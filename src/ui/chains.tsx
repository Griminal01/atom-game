/**
 * Chart › Chains (Phase 4): the actinide parents the floods left, and the six daughter elements
 * growing in down their decay chains toward secular equilibrium.
 */
import { fmtNum, fmtTime } from '../core/format';
import { computeMods } from '../core/rules';
import { chainHeat, chainMult, equilibrium, routeShares, barAfter, barCounting } from '../core/chains';
import { ACTINIDE_AT, DAUGHTERS, PARENT_DEFS, R_ONLY, type Parent } from '../data/actinides';
import { ELEMENT_BY_SYM } from '../data/elements';
import { game } from '../game';
import { Why, useClock } from './explain';

const LIVE: Parent[] = ['th232', 'u238', 'u235'];
const EXTINCT: Parent[] = ['np237', 'pu244', 'cm247'];

/** The four series as α ↙ / β ↖ hops, drawn on a small (N, Z) grid. */
const SERIES: { name: string; color: string; steps: [string, number, number][] }[] = [
  { name: 'Thorium 4n', color: '#ffa94d', steps: [['²³²Th', 90, 142], ['²²⁸Ra', 88, 140], ['²²⁸Ac', 89, 139], ['²²⁸Th', 90, 138], ['²²⁴Ra', 88, 136], ['²²⁰Rn', 86, 134], ['²¹⁶Po', 84, 132], ['²¹²Pb', 82, 130], ['²⁰⁸Pb', 82, 126]] },
  { name: 'Uranium 4n+2', color: '#ffd43b', steps: [['²³⁸U', 92, 146], ['²³⁴Th', 90, 144], ['²³⁴U', 92, 142], ['²³⁰Th', 90, 140], ['²²⁶Ra', 88, 138], ['²²²Rn', 86, 136], ['²¹⁸Po', 84, 134], ['²¹⁴Pb', 82, 132], ['²⁰⁶Pb', 82, 124]] },
  { name: 'Actinium 4n+3', color: '#b2f25c', steps: [['²³⁵U', 92, 143], ['²³¹Th', 90, 141], ['²³¹Pa', 91, 140], ['²²⁷Ac', 89, 138], ['²²³Ra', 88, 135], ['²¹⁹Rn', 86, 133], ['²¹⁵Po', 84, 131], ['²¹¹Pb', 82, 129], ['²⁰⁷Pb', 82, 125]] },
  { name: 'Neptunium 4n+1', color: '#74c0fc', steps: [['²³⁷Np', 93, 144], ['²³³Pa', 91, 142], ['²³³U', 92, 141], ['²²⁹Th', 90, 139], ['²²⁵Ra', 88, 137], ['²²⁵Ac', 89, 136], ['²²¹Fr', 87, 134], ['²¹⁷At', 85, 132], ['²⁰⁹Bi', 83, 126]] },
];

/** Where each parent's label sits, so ²³⁵U and ²³⁷Np (one cell apart) don't collide. */
const LBL: [number, number, 'start' | 'middle' | 'end'][] = [[0, 11, 'middle'], [0, 12, 'end'], [-5, 3, 'end'], [5, -1, 'start']];

function Cascade() {
  const t = useClock('cascade', 1.2);
  const W = 300, H = 92;
  const x = (n: number) => 8 + ((n - 123) / (147 - 123)) * (W - 16);
  const y = (z: number) => H - 8 - ((z - 81.5) / (93.5 - 81.5)) * (H - 16);
  return (
    <svg class="cascade" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="The four decay series: alpha decays step down and left, beta decays step up and left">
      {SERIES.map((se, k) => {
        const pts = se.steps.map(([, z, n]) => `${x(n)},${y(z)}`).join(' ');
        const u = ((t * 0.9 + k * 0.6) % se.steps.length);
        const i = Math.floor(u), f = u - i;
        const a = se.steps[i], b = se.steps[Math.min(i + 1, se.steps.length - 1)];
        const dx = x(a[2] + (b[2] - a[2]) * f), dy = y(a[1] + (b[1] - a[1]) * f);
        return (
          <g key={se.name}>
            <polyline points={pts} fill="none" stroke={se.color} stroke-width="1.2" opacity="0.45" />
            {se.steps.map(([lbl, z, n], j) => <circle key={j} cx={x(n)} cy={y(z)} r={j === 0 ? 3 : 1.8} fill={se.color} opacity={j === 0 || j === se.steps.length - 1 ? 0.95 : 0.55}><title>{lbl}</title></circle>)}
            <circle cx={dx} cy={dy} r="2.6" fill="#fff" />
            <text x={x(se.steps[0][2]) + LBL[k][0]} y={y(se.steps[0][1]) + LBL[k][1]} class="fl-lbl" fill={se.color} text-anchor={LBL[k][2]}>{se.steps[0][0]}</text>
          </g>
        );
      })}
      <text x={W - 8} y={H - 2} class="fl-lbl" text-anchor="end">α ↙  β⁻ ↖</text>
    </svg>
  );
}

const logBar = (v: number, of: number) => (v <= 0 ? 0 : Math.max(0, Math.min(1, Math.log10(1 + v) / Math.log10(1 + of))));

export function ChainsView() {
  game.version.value;
  const s = game.s;
  const m = computeMods(s);
  const mult = chainMult(s, m);
  const heat = chainHeat(s);
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Decay Chains<Why id="chains" /></h2>
          <div class="sub">Chain heat ×{mult.toFixed(2)} energy, forever · {s.rcharted.length}/{R_ONLY.length} r-only isotopes charted</div>
        </div>
      </div>
      <Cascade />
      <div class="ch-parents">
        {LIVE.map((p) => (
          <div key={p} class="chp">
            <b>{PARENT_DEFS[p].label}</b>
            <span class="num">{fmtNum(s.act[p])}</span>
            <small>{PARENT_DEFS[p].series}</small>
          </div>
        ))}
      </div>
      <div class="ch-parents extinct">
        {EXTINCT.map((p) => {
          const d = PARENT_DEFS[p];
          return (
            <div key={p} class="chp">
              <b>{d.label}</b>
              <span class="num">{s.act[p] >= 1 ? fmtNum(s.act[p]) : '—'}</span>
              <small>extinct · halves every {fmtTime(d.gameHalf!)}{d.into ? ` → ${PARENT_DEFS[d.into].label}` : ''}</small>
            </div>
          );
        })}
      </div>
      {s.oklo.top > 0 && s.act.u235 < s.oklo.top * 0.999 && (
        <div class="sub" style={{ margin: '0 2px 8px' }}>The Oklo Pile has burned {Math.round((1 - s.act.u235 / s.oklo.top) * 100)}% of your peak uranium-235: Pa, Ac and Fr grow in from less.</div>
      )}
      {DAUGHTERS.map((d) => {
        const el = ELEMENT_BY_SYM[d.sym];
        const now = s.chain[d.sym] ?? 0;
        const eq = equilibrium(s, d.sym);
        const found = s.discovered.includes(d.sym);
        const bar = s.made[d.sym] ?? 0;
        const need = ACTINIDE_AT[d.sym];
        const routes = routeShares(s, d.sym).filter((r) => r.n > 0).sort((a, b) => b.n - a.n);
        return (
          <div key={d.sym} class={`chd ${found ? 'found' : ''}`}>
            <div class="row">
              <span class="chd-sym">{d.sym}</span>
              <div class="grow">
                <div class="chd-n">{el.name}{found && <span class="ok"> ✓</span>}</div>
                <div class="chd-r">{routes.length ? routes.map((r) => `${r.iso} from ${PARENT_DEFS[r.parent].label}`).slice(0, 2).join(' · ') : 'No parent yet'}</div>
              </div>
              <span class="num chd-v">{fmtNum(now)}</span>
            </div>
            <div class="chd-bars">
              <div class="chd-bar" title="Grown in, against equilibrium"><i style={{ width: `${eq > 0 ? Math.min(1, now / eq) * 100 : 0}%` }} /><span>equilibrium {eq > 0 ? `${Math.min(100, Math.round((now / eq) * 100))}%` : '—'}</span></div>
              {!found && (barCounting(s, d.sym)
                ? <div class="chd-bar disc" title="Discovery: the most atoms present at once"><i style={{ width: `${logBar(bar, need) * 100}%` }} /><span>{fmtNum(bar)} / {fmtNum(need)}</span></div>
                : <div class="chd-bar disc wait" title="You can't pick it out of the mix until you know the element above it"><span>Counts once {barAfter(d.sym)} is found</span></div>)}
            </div>
            <div class="chd-note">{d.note}</div>
          </div>
        );
      })}
      <div class="sub" style={{ margin: '8px 2px' }}>Decay heat {fmtNum(heat)} MeV·Gy⁻¹ from {fmtNum(s.act.th232 + s.act.u238 + s.act.u235)} parent atoms. About half of Earth's own heat comes from these same chains.</div>
    </>
  );
}
