import { useState } from 'preact/hooks';
import { fmtEnergy, fmtNum } from '../core/format';
import { canCollapse, CHANDRA, COLLAPSE_BASE, COLLAPSE_REQUIRES, coreBonus, coreMass, stardustGain } from '../core/rules';
import { ELEMENT_BY_SYM } from '../data/elements';
import { PERKS, PERK_BY_ID, SOUTH_Y } from '../data/perks';
import { game } from '../game';
import { IconDust } from './icons';
import { ExperimentsView } from './experiments';
import { labsOpen } from '../core/experiments';
import { LadderTrack, StarLine } from './star';
import { Why } from './explain';
import { NovaCard, RemnantsView, IconRM } from './nova';
import { featureOpen } from '../data/ladder';
import { perkCost } from '../core/rules';

/** Where this star's Stardust-per-minute sits against its best: collapse near the peak for the fastest climb. */
function DustMeter() {
  const d = game.dust;
  const f = d.peak > 0 ? d.rate / d.peak : 0;
  const past = game.pastDustPeak();
  return (
    <div class={`dust-meter ${past ? 'past' : ''}`}>
      <div class="track"><i style={{ width: `${Math.min(1, f) * 100}%` }} /></div>
      <span>{past ? 'Past the peak: collapsing now is efficient' : f >= 0.97 ? 'At peak rate, still climbing' : 'Near the peak'}</span>
    </div>
  );
}

/** Star positions in percent, pulled in from the edges so labels never clip. */
const skyX = (x: number) => 11 + x * 78;
const skyY = (y: number) => 3 + y * 93;

export function CosmosPanel() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const [sel, setSel] = useState<string>('core');
  const view = game.cosmosView.value;
  const setView = (v: 'stars' | 'remnants' | 'exp') => { game.cosmosView.value = v; };
  const remOpen = featureOpen(s, 'remnants');
  const gain = stardustGain(s);
  const ready = canCollapse(s);
  const p = PERK_BY_ID[sel];
  const lvl = s.perks[sel] ?? 0;
  const linked = !p.links.length || p.links.some((q) => (s.perks[q] ?? 0) > 0);
  const maxed = lvl >= p.max;
  const cost = perkCost(s, sel, lvl);
  // after the first collapse the constellation is what you came here for, unless another collapse is ready
  const hasReq = s.discovered.includes(COLLAPSE_REQUIRES);
  const starsFirst = !ready && s.collapses > 0;
  const collapseCard = (
    <div class="collapse-card">
      <h3>Stellar Collapse</h3>
      <p>
        Your star runs out of fuel and its core collapses. You lose this run's energy, reactions, collider and research.
        You keep discoveries, Quarks and scientists, and gain <b>Stardust</b> for permanent perks.
      </p>
      <div class="kv">
        <span>Requires</span><span style={{ color: hasReq ? 'var(--mint)' : 'var(--amber)' }}>{ELEMENT_BY_SYM[COLLAPSE_REQUIRES].name} discovered {hasReq ? '✓' : '✗'}</span>
        <span>Energy this run</span><span>{fmtEnergy(s.runEnergy)}</span>
        {coreMass(s) > 0 && <><span>Iron core</span><span>{coreMass(s).toFixed(2)} / {CHANDRA} M☉ · ×{coreBonus(s).toFixed(2)}</span></>}
        <span>Stardust if you collapse now</span><span style={{ color: '#ffe8a3' }}>+{fmtNum(gain)}{s.stardust > 0 && gain > 0 ? <small class="rel"> ×{fmtNum((s.stardust + gain) / s.stardust, true)} yours</small> : null}</span>
        {ready && game.dust.rate > 0 && <><span>Per minute of this star</span><span>{fmtNum(game.dust.rate, true)}/min <small class="rel">peak {fmtNum(game.dust.peak, true)}</small></span></>}
      </div>
      {ready && game.dust.rate > 0 && <DustMeter />}
      {!ready && hasReq && <p style={{ margin: '0 0 8px' }}>Needs at least {fmtEnergy(COLLAPSE_BASE)} made this run.</p>}
      <button class={`buy wide ${ready ? 'ok gold' : ''}`} onClick={() => ready && game.showModal({ k: 'collapse' })}>
        <span class="x">{ready ? 'Collapse the star' : 'Not ready'}</span>
        {ready && <span class="c num">+{fmtNum(gain)} ✦</span>}
      </button>
    </div>
  );

  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Cosmos<Why id="collapse" /></h2>
          <div class="sub">Star {s.collapses + 1} · <StarLine id={s.lab ? s.lab.main.star : s.star} /></div>
        </div>
        <span class="hdr-cur">
          <span class="dust num"><IconDust />{fmtNum(s.stardust)}</span>
          {s.supernovae > 0 && <span class="dust num" style={{ color: '#74c0fc' }}><IconRM />{fmtNum(s.remnantMass)}</span>}
        </span>
      </div>
      <LadderTrack s={s.lab ? s.lab.main : s} />
      {(labsOpen(s) || remOpen) && (
        <div class="seg lab-seg" style={{ marginBottom: "10px" }}>
          {([['stars', 'Stars', true], ['remnants', 'Remnants', remOpen], ['exp', 'Experiments', labsOpen(s)]] as const).filter((x) => x[2]).map(([v, label]) => (
            <button key={v} class={view === v ? 'on' : ''} onClick={() => setView(v)}>{label}</button>
          ))}
        </div>
      )}
      {view === 'remnants' && remOpen ? <RemnantsView /> : view === 'exp' && labsOpen(s) ? (s.lab ? <div class="sub" style={{ margin: '10px 2px' }}>An experiment is running. Finish or leave it from the banner at the top.</div> : <ExperimentsView />) : <>
      {s.lab && <div class="sub" style={{ margin: '0 2px 10px', color: 'var(--amber)' }}>Experiment running: Collapse and the constellation wait for your main star.</div>}
      {!starsFirst && collapseCard}
      {!starsFirst && <NovaCard />}
      <div class="sec-h"><div><h2>Constellation</h2><div class="sub">{s.totalStardust > 0 ? 'Light stars connected to ones you\'ve already lit. Start from Sirius.' : 'Your first Stellar Collapse earns Stardust to light these stars.'}</div></div></div>
      <div class="constellation">
        <svg viewBox="0 0 100 140" preserveAspectRatio="none">
          <line x1="4" y1={skyY(SOUTH_Y) * 1.4} x2="96" y2={skyY(SOUTH_Y) * 1.4} stroke="rgba(255,232,163,0.12)" stroke-dasharray="1.5 2" vector-effect="non-scaling-stroke" />
          {PERKS.flatMap((a) => a.links.map((b) => {
            const q = PERK_BY_ID[b];
            const lit = (s.perks[a.id] ?? 0) > 0 && (s.perks[b] ?? 0) > 0;
            return <line key={a.id + b} x1={skyX(a.x)} y1={skyY(a.y) * 1.4} x2={skyX(q.x)} y2={skyY(q.y) * 1.4} stroke={lit ? '#ffe8a3' : 'rgba(255,232,163,0.2)'} stroke-width={lit ? 1.6 : 1} vector-effect="non-scaling-stroke" />;
          }))}
        </svg>
        <div class="sky-lbl" style={{ top: `${skyY(SOUTH_Y)}%` }}>{(s.perks.massive ?? 0) > 0 ? 'Southern sky' : 'Southern sky · light Eta Carinae'}</div>
        {PERKS.map((q) => {
          const l = s.perks[q.id] ?? 0;
          const can = (!q.links.length || q.links.some((x) => (s.perks[x] ?? 0) > 0)) && l < q.max && s.stardust >= perkCost(s, q.id, l);
          return (
            <button key={q.id} class={`star ${q.y > SOUTH_Y && !(s.perks.massive ?? 0) ? 'far' : ''} ${l > 0 ? 'lit' : ''} ${can ? 'avail' : ''} ${sel === q.id ? 'sel' : ''}`} style={{ left: `${skyX(q.x)}%`, top: `${skyY(q.y)}%` }} onClick={() => setSel(q.id)}>
              <span class="o" />
              <span class="lbl">{q.star}</span>
              {l > 0 && <span class="lvl num">{l}/{q.max}</span>}
            </button>
          );
        })}
      </div>
      <div class="detail" style={{ marginTop: '10px', borderColor: 'rgba(255,232,163,0.4)' }}>
        <div class="row">
          <h3 class="grow" style={{ color: '#ffe8a3' }}>{p.name}</h3>
          <span class="pill">{p.star} · {lvl}/{p.max}</span>
        </div>
        <p>{p.desc(lvl)}</p>
        {!linked && <p style={{ color: 'var(--amber)' }}>Light a connected star first: {p.links.map((x) => PERK_BY_ID[x].name).join(' or ')}.</p>}
        {!maxed && (
          <button class={`buy wide ${linked && s.stardust >= cost ? 'ok gold' : ''}`} onClick={() => game.buyPerk(sel)}>
            <span class="x">{lvl ? 'Brighten' : 'Light star'}</span>
            <span class="c num"><IconDust />{cost}</span>
          </button>
        )}
      </div>
      {starsFirst && collapseCard}
      {starsFirst && <NovaCard />}
      </>}
    </>
  );
}
