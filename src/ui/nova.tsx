/**
 * Phase 4 screens: the Supernova card and confirm, the Neutron Flood, its results, and the
 * Remnant Field with its perk tree.
 */
import { useEffect, useState } from 'preact/hooks';
import { fmtNum } from '../core/format';
import { CHANDRA, coreMass, stardustGain } from '../core/rules';
import { FLOOD_MODEL, FLOOD_T, bestFreeze, floodR, floodShares, type FloodResult } from '../core/rprocess';
import { NOVA_REQUIRES, novaBlock, remnantCount, remnantGain, remnantOf, rperkOpen, KEPT_PERKS } from '../core/supernova';
import { PARENT_DEFS, type Parent } from '../data/actinides';
import { featureOpen, novaRungsAt, nextNovaRung } from '../data/ladder';
import { PERK_BY_ID } from '../data/perks';
import { REMNANT_NAME, REMNANT_OF, RPERKS, type RBranch, type Remnant, type RemnantKind } from '../data/remnants';
import { STARS, STAR_BY_ID, starsUnlocked } from '../data/stars';
import { game } from '../game';
import { IconDust } from './icons';
import { LadderReveal, StarLine, StarOrb } from './star';
import { Why, useClock } from './explain';

const NS = '#74c0fc';
const BH = '#b197fc';
export const kindColor = (k: RemnantKind) => (k === 'ns' ? NS : BH);

/** Remnant Mass icon: a small collapsed star. */
export function IconRM() {
  return (
    <svg class="ico" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="3" fill="currentColor" />
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.55" />
    </svg>
  );
}

// ------------------------------------------------------------------ the card in Cosmos

const BLOCK_TEXT: Record<string, string> = {
  star: 'Only a massive star can explode: red or blue supergiants leave neutron stars, O, Wolf–Rayet and LBV stars leave black holes. Pick one at your next collapse.',
  core: `Grow this star's iron core to the Chandrasekhar limit, ${CHANDRA} M☉.`,
  run: 'Make enough energy this run for a Stellar Collapse first.',
  flood: 'A Neutron Flood is waiting for its freeze-out.',
  lab: 'Not inside an experiment.',
};

export function NovaCard() {
  game.version.value;
  const s = game.s;
  if (!s.discovered.includes(NOVA_REQUIRES) && s.supernovae === 0) return null;
  const block = novaBlock(s);
  const k = remnantOf(s.star);
  const gain = remnantGain(s);
  const core = coreMass(s);
  const next = nextNovaRung(s);
  return (
    <div class="nova-card">
      <h3>Supernova<Why id="supernova" /></h3>
      <p>
        A massive star whose iron core reaches {CHANDRA} M☉ can explode instead of collapsing. You lose Stardust and the
        constellation too, but gain <b>Remnant Mass</b>, a remnant, and a <b>Neutron Flood</b> that makes thorium and uranium.
      </p>
      <div class="kv">
        <span>This star</span><span>{STAR_BY_ID[s.star]?.name ?? s.star} · {k ? <b style={{ color: kindColor(k) }}>{REMNANT_NAME[k].toLowerCase()}</b> : <span style={{ color: 'var(--amber)' }}>too light</span>}</span>
        <span>Iron core</span><span style={{ color: core >= CHANDRA ? 'var(--mint)' : undefined }}>{core.toFixed(2)} / {CHANDRA} M☉ {core >= CHANDRA ? '✓' : ''}</span>
        <span>Stardust since last supernova</span><span>{fmtNum(s.dustSinceNova + stardustGain(s))}</span>
        <span>Remnant Mass now</span><span style={{ color: NS }}>+{fmtNum(gain)}</span>
      </div>
      {block && block !== 'po' && <p class="nova-why">{BLOCK_TEXT[block]}</p>}
      {next && <div class="sub" style={{ margin: '0 0 8px' }}>Supernova {next.at} brings <b>{next.name}</b>.</div>}
      <button class={`buy wide ${!block ? 'ok nova' : ''}`} onClick={() => !block && game.showModal({ k: 'nova' })}>
        <span class="x">{!block ? 'Go Supernova' : 'Not ready'}</span>
        {!block && <span class="c num"><IconRM />+{fmtNum(gain)}</span>}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ confirm

export function NovaConfirm() {
  game.version.value;
  const s = game.s;
  const gain = remnantGain(s);
  const k = remnantOf(s.star)!;
  const choices = STARS.slice(0, starsUnlocked(s.collapses + 1));
  const [pick, setPick] = useState(choices.find((c) => REMNANT_OF[c.id])?.id ?? s.star);
  const kept = KEPT_PERKS.filter((id) => (s.perks[id] ?? 0) > 0).map((id) => PERK_BY_ID[id].star);
  return (
    <>
      <div class="kicker" style={{ color: kindColor(k) }}>Supernova {s.supernovae + 1}</div>
      <h2>Let the core collapse?</h2>
      <div class="lead">
        Everything a Stellar Collapse resets goes, and so do your <b>{fmtNum(s.stardust + stardustGain(s))} Stardust</b> and
        the constellation{kept.length ? ` (except ${kept.join(' and ')}, which open whole eras)` : ''}. You keep discoveries, Quarks,
        scientists, the Hot Cell and every Remnant perk.
      </div>
      <div class="rewards">
        <span class="reward" style={{ color: NS }}><IconRM />+{fmtNum(gain)} Remnant Mass</span>
        <span class="reward" style={{ color: kindColor(k) }}>{REMNANT_NAME[k]}</span>
      </div>
      <div class="next-star">
        <StarOrb id={pick} size={44} />
        <div class="grow">
          <div class="ns-k">The next star forms from the enriched gas</div>
          <StarLine id={pick} />
          {REMNANT_OF[pick] && <div class="sub">Can go Supernova → {REMNANT_NAME[REMNANT_OF[pick]].toLowerCase()}</div>}
        </div>
      </div>
      <div class="star-pick" role="radiogroup" aria-label="Next star">
        {choices.map((st) => (
          <button key={st.id} role="radio" aria-checked={pick === st.id} class={pick === st.id ? 'on' : ''} onClick={() => setPick(st.id)} title={st.name}>
            <StarOrb id={st.id} size={26} />
            <span>{st.cls.split(' ')[0]}</span>
          </button>
        ))}
      </div>
      <LadderReveal rungs={novaRungsAt(s.supernovae + 1)} title="It also brings" />
      <div class="row" style={{ gap: '8px', marginTop: '12px' }}>
        <button class="btn grow" style={{ height: '48px' }} onClick={() => game.closeModal()}>Not yet</button>
        <button class="buy ok nova wide grow" style={{ width: 'auto' }} onClick={() => { game.closeModal(); game.supernova(pick); }}><span class="x">Go Supernova</span></button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ the Neutron Flood

/** The r-process path across the Chart (N, Z): out along the neutron-rich side, climbing at the magic numbers. */
const R_PATH: [number, number][] = [[30, 26], [50, 30], [50, 38], [82, 46], [82, 52], [126, 66], [126, 74], [150, 88], [162, 98]];
/** Mass number along the path, for placing the front: A ≈ 56 + R (R is neutrons caught per seed). */
const PATH_A = R_PATH.map(([n, z]) => n + z);
const stableN = (z: number) => z + 0.0064 * z * z;
const FW = 300, FH = 190;
const fx = (n: number) => 14 + ((n - 26) / (170 - 26)) * (FW - 24);
const fy = (z: number) => FH - 14 - ((z - 24) / (100 - 24)) * (FH - 26);

function pathAt(a: number): [number, number] {
  if (a <= PATH_A[0]) return R_PATH[0];
  for (let i = 1; i < R_PATH.length; i++) {
    if (a <= PATH_A[i]) {
      const u = (a - PATH_A[i - 1]) / (PATH_A[i] - PATH_A[i - 1]);
      return [R_PATH[i - 1][0] + u * (R_PATH[i][0] - R_PATH[i - 1][0]), R_PATH[i - 1][1] + u * (R_PATH[i][1] - R_PATH[i - 1][1])];
    }
  }
  return R_PATH[R_PATH.length - 1];
}

function FloodChart({ R, k, t }: { R: number; k: RemnantKind; t: number }) {
  const sh = floodShares(R);
  const a = 56 + R;
  const [n, z] = pathAt(Math.min(a, PATH_A[PATH_A.length - 1]));
  const valley = Array.from({ length: 16 }, (_, i) => 26 + i * 4.6).map((zz) => `${fx(stableN(zz))},${fy(zz)}`).join(' ');
  const pathPts = R_PATH.map(([nn, zz]) => `${fx(nn)},${fy(zz)}`).join(' ');
  const done: string[] = [];
  for (let i = 1; i < R_PATH.length && PATH_A[i - 1] <= a; i++) done.push(`${fx(R_PATH[i - 1][0])},${fy(R_PATH[i - 1][1])}`);
  done.push(`${fx(n)},${fy(z)}`);
  const peaks: { n: number; z: number; v: number; lbl: string }[] = [
    { n: 50, z: 34, v: sig((R - 15) / 6), lbl: 'N 50' },
    { n: 82, z: 49, v: sh.p2, lbl: 'N 82' },
    { n: 126, z: 70, v: sh.p3, lbl: 'N 126' },
  ];
  const pulse = 0.6 + 0.4 * Math.sin(t * 9);
  return (
    <svg class="flood-svg" viewBox={`0 0 ${FW} ${FH}`} role="img" aria-label={`Neutron Flood, R = ${Math.round(R)}`}>
      <defs>
        <radialGradient id="fl-front"><stop offset="0" stop-color="#fff" /><stop offset="0.4" stop-color="#b2f25c" /><stop offset="1" stop-color="#b2f25c" stop-opacity="0" /></radialGradient>
      </defs>
      {[50, 82, 126].map((m) => <line key={m} x1={fx(m)} x2={fx(m)} y1={12} y2={FH - 14} stroke="rgba(120,150,255,0.13)" stroke-dasharray="2 3" />)}
      <polyline points={valley} fill="none" stroke="rgba(255,232,163,0.55)" stroke-width="5" stroke-linecap="round" opacity="0.35" />
      <text x={fx(stableN(64)) - 6} y={fy(64) - 8} class="fl-lbl" text-anchor="end">valley of stability</text>
      <polyline points={pathPts} fill="none" stroke="rgba(178,242,92,0.22)" stroke-width="2" stroke-dasharray="3 3" />
      <polyline points={done.join(' ')} fill="none" stroke="#b2f25c" stroke-width="2.4" stroke-linejoin="round" />
      {peaks.map((p) => (
        <g key={p.lbl}>
          <circle cx={fx(p.n)} cy={fy(p.z)} r={3 + 7 * p.v} fill="#b2f25c" opacity={0.15 + 0.5 * p.v} />
          <text x={fx(p.n) + 4} y={FH - 4} class="fl-lbl">{p.lbl}</text>
        </g>
      ))}
      {/* the actinides, and fission when the path runs past them */}
      <rect x={fx(140)} y={fy(98)} width={fx(166) - fx(140)} height={fy(88) - fy(98)} rx="3" fill={`rgba(255,212,59,${0.08 + 0.5 * sh.act})`} stroke="rgba(255,212,59,0.5)" />
      <text x={fx(153)} y={fy(98) - 3} class="fl-lbl" text-anchor="middle">Th · U</text>
      {sh.fis > 0.05 && (
        <g opacity={Math.min(1, sh.fis * 1.5) * pulse}>
          <path d={`M${fx(150)},${fy(90)} Q${fx(120)},${fy(80)} ${fx(84)},${fy(52)}`} fill="none" stroke="#ff6b6b" stroke-width="1.6" stroke-dasharray="3 2" />
          <text x={fx(112)} y={fy(84)} class="fl-lbl" fill="#ff8787">fission</text>
        </g>
      )}
      <circle cx={fx(n)} cy={fy(z)} r={9 + 3 * pulse} fill="url(#fl-front)" />
      <text x={6} y={12} class="fl-lbl">Z ↑</text>
      <text x={FW - 6} y={FH - 4} class="fl-lbl" text-anchor="end">N →</text>
      <text x={30} y={12} class="fl-lbl">{k === 'ns' ? 'magnetorotational jet' : 'collapsar disk wind'}</text>
    </svg>
  );
}

const sig = (x: number) => 1 / (1 + Math.exp(-x));

/** R meter: where the yield is, where you are, and where the best freeze is. */
function RMeter({ R, k }: { R: number; k: RemnantKind }) {
  const max = FLOOD_MODEL[k].rmax;
  const W = 300, H = 46;
  const xs = (r: number) => 4 + (r / max) * (W - 8);
  const pts: string[] = [];
  for (let r = 0; r <= max; r += max / 60) pts.push(`${xs(r)},${H - 6 - floodShares(r).act * (H - 14)}`);
  const fis: string[] = [];
  for (let r = 0; r <= max; r += max / 60) fis.push(`${xs(r)},${H - 6 - floodShares(r).fis * (H - 14)}`);
  const best = floodR(k, bestFreeze(k));
  return (
    <svg class="rmeter" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <polygon points={`${xs(0)},${H - 6} ${pts.join(' ')} ${xs(max)},${H - 6}`} fill="rgba(255,212,59,0.2)" stroke="rgba(255,212,59,0.7)" />
      <polyline points={fis.join(' ')} fill="none" stroke="rgba(255,107,107,0.6)" stroke-dasharray="3 2" />
      <line x1={xs(best)} x2={xs(best)} y1={2} y2={H - 4} stroke="var(--mint)" stroke-dasharray="2 2" />
      <text x={xs(best)} y={9} class="fl-lbl" text-anchor="middle" fill="var(--mint)">best</text>
      <line x1={xs(R)} x2={xs(R)} y1={0} y2={H} stroke="#fff" stroke-width="2.5" />
      <line x1={4} x2={W - 4} y1={H - 6} y2={H - 6} stroke="rgba(120,150,255,0.35)" />
    </svg>
  );
}

export function FloodView() {
  game.version.value;
  const s = game.s;
  const f = s.flood;
  const clock = useClock('flood', 0);
  // between sim ticks, run the front on smoothly from the last tick's time
  const [base, setBase] = useState({ t: f?.t ?? 0, at: performance.now() });
  useEffect(() => { setBase({ t: f?.t ?? 0, at: performance.now() }); }, [f?.t]);
  if (!f) return null;
  const t = f.on ? Math.min(FLOOD_T, base.t + Math.min(0.12, (performance.now() - base.at) / 1000)) : 0;
  const R = floodR(f.k, t);
  const sh = floodShares(R);
  const auto = featureOpen(s, 'freezeout');
  const first = s.supernovae <= 1;
  return (
    <>
      <div class="kicker" style={{ color: '#b2f25c' }}>The r-process · {REMNANT_NAME[f.k]}</div>
      <h2>Neutron Flood<Why id="rprocess" /></h2>
      {!f.on && (
        <div class="lead">
          The core has bounced. For about a second, neutrons flood the iron seeds far faster than they can decay, driving them out
          along the neutron-rich edge of the Chart. Call <b>freeze-out</b> when the matter reaches the actinides:
          {f.k === 'ns' ? ' a neutron star\'s flood is gentle, and even waiting to the end pays well.' : ' a black hole\'s flood is fast and rich, but run it too long and the actinides fission.'}
        </div>
      )}
      <FloodChart R={R} k={f.k} t={clock} />
      <RMeter R={R} k={f.k} />
      <div class="flood-stats">
        <span>R <b class="num">{Math.round(R)}</b></span>
        <span>Actinides <b class="num" style={{ color: '#ffd43b' }}>{Math.round(sh.act * FLOOD_MODEL[f.k].mass * 100)}%</b></span>
        <span>Fission <b class="num" style={{ color: sh.fis > 0.2 ? '#ff8787' : undefined }}>{Math.round(sh.fis * 100)}%</b></span>
        <span><b class="num">{f.on ? Math.max(0, FLOOD_T - t).toFixed(1) : FLOOD_T.toFixed(0)}</b> s</span>
      </div>
      {!f.on ? (
        <button class="buy ok nova wide" onClick={() => game.startFlood()}><span class="x">Start the flood</span></button>
      ) : auto ? (
        <div class="sub" style={{ textAlign: 'center', margin: '8px 0' }}>The Freeze-out Controller will call it at R ≈ {Math.round(floodR(f.k, bestFreeze(f.k)))}.</div>
      ) : (
        <button class="buy ok freeze wide" onClick={() => game.freeze()}><span class="x">Freeze-out</span></button>
      )}
      {first && f.on && !auto && <div class="sub" style={{ textAlign: 'center', marginTop: '6px' }}>Tap when the white line reaches the green "best" mark.</div>}
    </>
  );
}

// ------------------------------------------------------------------ results

const PARENT_ORDER: Parent[] = ['th232', 'u238', 'u235', 'np237', 'pu244', 'cm247'];

export function FloodDone({ r }: { r: FloodResult }) {
  const s = game.s;
  const rem = s.remnants[s.remnants.length - 1];
  const rungs = novaRungsAt(s.supernovae);
  const grade = r.shares.act > 0.75 ? 'A rich freeze-out' : r.shares.fis > 0.5 ? 'Most of it fissioned' : r.shares.act > 0.3 ? 'A fair freeze-out' : 'An early freeze-out';
  return (
    <>
      <div class="kicker" style={{ color: '#b2f25c' }}>Freeze-out at R = {Math.round(r.R)}</div>
      <h2>{grade}</h2>
      <div class="lead">
        The neutrons ran out and every nucleus β-decayed back down the diagonals to the valley of stability.
        {r.charted.length > 0 && <> {r.charted.length} r-only isotopes charted (+{r.charted.length}% energy).</>}
      </div>
      <div class="flood-made">
        {PARENT_ORDER.map((p) => (
          <div key={p} class="fm-row">
            <span class="fm-iso">{PARENT_DEFS[p].label}</span>
            <span class="fm-n num">{fmtNum(r.made[p] ?? 0)}</span>
            <span class="fm-note">{PARENT_DEFS[p].gameHalf ? 'extinct: decays over hours' : PARENT_DEFS[p].series}</span>
          </div>
        ))}
      </div>
      <div class="rewards">
        {r.dust > 0 && <span class="reward" style={{ color: '#ffe8a3' }}><IconDust />+{fmtNum(r.dust)} fission Stardust</span>}
        {rem && <span class="reward" style={{ color: kindColor(rem.k) }}>{REMNANT_NAME[rem.k]} · {rem.m} M☉</span>}
      </div>
      <LadderReveal rungs={rungs} title="New on the Star Ladder" />
      <button class="buy ok nova wide" style={{ marginTop: '12px' }} onClick={() => { game.closeModal(); game.cosmosView.value = 'remnants'; game.openTab('cosmos'); }}>
        <span class="x">See the Remnant Field</span>
      </button>
    </>
  );
}

// ------------------------------------------------------------------ the Remnant Field

/** A stable scatter for remnant i. */
function spot(i: number): [number, number] {
  const a = i * 2.399963;
  const r = 0.18 + 0.3 * Math.sqrt((i + 0.5) / 9);
  return [50 + Math.cos(a) * r * 92, 50 + Math.sin(a) * r * 70];
}

function RemnantGlyph({ r, x, y, t }: { r: Remnant; x: number; y: number; t: number }) {
  if (r.k === 'ns') {
    const ang = ((t * (90 + r.n * 37)) % 360);
    return (
      <g transform={`translate(${x} ${y})`}>
        <g transform={`rotate(${ang})`}>
          <path d="M0,0 L-3,-26 L3,-26 Z M0,0 L-3,26 L3,26 Z" fill="url(#rf-beam)" />
        </g>
        <circle r="2.6" fill="#e7f5ff" />
        <circle r="5" fill={NS} opacity="0.35" />
        <text y="12" class="rf-lbl" text-anchor="middle">{r.m} M☉</text>
      </g>
    );
  }
  const rr = 3 + Math.log2(r.m) * 0.8;
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx={rr * 2.6} ry={rr * 0.75} fill="none" stroke="url(#rf-disk)" stroke-width="2.2" transform={`rotate(${-18 + r.n * 11})`} opacity={0.75 + 0.25 * Math.sin(t * 3 + r.n)} />
      <circle r={rr} fill="#05030c" stroke={BH} stroke-width="0.8" />
      <text y={rr + 9} class="rf-lbl" text-anchor="middle">{r.m} M☉</text>
    </g>
  );
}

export function RemnantField() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const t = useClock('field', 0.5);
  return (
    <div class="remnant-field">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`${s.remnants.length} remnants`}>
        <defs>
          <linearGradient id="rf-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={NS} stop-opacity="0.05" /><stop offset="0.5" stop-color="#fff" stop-opacity="0.8" /><stop offset="1" stop-color={NS} stop-opacity="0.05" /></linearGradient>
          <linearGradient id="rf-disk"><stop offset="0" stop-color="#ffa94d" /><stop offset="0.5" stop-color="#fff3bf" /><stop offset="1" stop-color={BH} /></linearGradient>
        </defs>
        {s.remnants.map((r, i) => { const [x, y] = spot(i); return <RemnantGlyph key={i} r={r} x={x} y={y} t={t} />; })}
      </svg>
      {!s.remnants.length && <div class="rf-empty">Your first supernova leaves its remnant here.</div>}
    </div>
  );
}

const BRANCH_INFO: Record<RBranch, { name: string; blurb: string; color: string }> = {
  trunk: { name: 'Any remnant', blurb: 'Open from your first supernova', color: '#ffe8a3' },
  pulsar: { name: 'Pulsar', blurb: 'Tiers open with each neutron star: steady and controllable', color: NS },
  accretion: { name: 'Accretion', blurb: 'Tiers open with each black hole: raw power', color: BH },
};

export function RemnantsView() {
  game.version.value;
  const s = game.s;
  const ns = remnantCount(s, 'ns'), bh = remnantCount(s, 'bh');
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Remnant Field<Why id="supernova" /></h2>
          <div class="sub">{ns} neutron star{ns === 1 ? '' : 's'} · {bh} black hole{bh === 1 ? '' : 's'} · never reset</div>
        </div>
        <span class="dust num" style={{ color: NS }}><IconRM />{fmtNum(s.remnantMass)}</span>
      </div>
      <RemnantField />
      {(['trunk', 'pulsar', 'accretion'] as RBranch[]).map((b) => (
        <div key={b} class="rp-branch">
          <div class="rp-h" style={{ color: BRANCH_INFO[b].color }}>{BRANCH_INFO[b].name}<small>{BRANCH_INFO[b].blurb}</small></div>
          {RPERKS.filter((p) => p.branch === b).map((p) => {
            const l = s.rperks[p.id] ?? 0;
            const open = rperkOpen(s, p.id);
            const max = l >= p.max;
            const cost = p.cost(l);
            const can = open && !max && s.remnantMass >= cost;
            const need = b === 'pulsar' ? `${p.tier} neutron star${p.tier > 1 ? 's' : ''}` : `${p.tier} black hole${p.tier > 1 ? 's' : ''}`;
            return (
              <div key={p.id} class={`rp ${open ? '' : 'locked'}`} style={{ '--c': BRANCH_INFO[b].color }}>
                <div class="grow">
                  <div class="rp-n">{p.name} <span class="num">{l}/{p.max}</span></div>
                  <div class="rp-d">{open ? (max ? p.desc(l - 1).split(' → ')[1] ?? p.desc(l) : p.desc(l)) : `Needs ${need}`}</div>
                  {open && <div class="rp-f">{p.fact}</div>}
                </div>
                {open && !max && (
                  <button class={`buy ${can ? 'ok nova' : ''}`} onClick={() => game.buyRPerk(p.id)}>
                    <span class="c num"><IconRM />{cost}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
