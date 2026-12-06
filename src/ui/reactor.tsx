import { useRef, useState } from 'preact/hooks';
import { featureOpen } from '../data/ladder';
import { stepResponse } from '../core/steering';
import { PidPanel } from './steering';
import { fmtEnergy, fmtMeV, fmtNum, fmtTime } from '../core/format';
import { SIDE_SHARE } from '../core/sim';
import {
  barrierOf, beamCurrent, channelCapacity, channelCost, CHANDRA, coreBonus, coreMass, photoShare, colliderStats, computeMods, discoveryMult, maxAffordable,
  MILESTONE_EVERY, nextMilestone,
} from '../core/rules';
import { CHANNEL_BY_ID, CHANNELS, ERAS, type ChannelDef, type ChannelId } from '../data/channels';
import { ISOTOPES, ISO_LIST, type Iso } from '../data/isotopes';
import { game } from '../game';
import { nucleusDataUrl } from '../render/textures';
import { IconBolt, IconLock } from './icons';
import { AutoChip } from './lab';
import { tutReactions, tutStep } from '../core/tutorial';
import { Why } from './explain';

/** Reactions with a "How it works" guide beside their name. */
const CH_WHY: Partial<Record<string, string>> = { alpha3: 'hoyle', cno: 'cno', spall: 'spallation', n13c: 'sprocess', n22ne: 'sprocess', oklo: 'fission' };

export function ReactorPanel() {
  game.version.value;
  const s = game.s;
  const mode = s.settings.buyMode;
  const stocks = ISO_LIST.filter((k) => k !== 'p' && s.stocks[k] >= 1);
  // show every unlocked reaction, plus the next locked one as a goal; fold the rest away
  const locked = CHANNELS.filter((c) => game.channelLocked(c.id));
  const teaser = locked.find((c) => c.id !== 'spall');
  const shown = new Set(CHANNELS.filter((c) => !game.channelLocked(c.id) || c === teaser || c.id === 'spall').map((c) => c.id));
  // the guided start shows one new thing at a time
  const guided = tutReactions(s);
  if (guided) for (const id of [...shown]) if (!guided.includes(id)) shown.delete(id);
  const hidden = guided ? 0 : CHANNELS.length - shown.size;
  // first-session nudge: point at the cheapest affordable upgrade until the player gets the idea
  const m = computeMods(s);
  const bought = Object.values(s.channels).reduce((a, b) => a + b, 0);
  const step = tutStep(s)?.id;
  const nudgeId = step === 'pp' || step === 'source' || step === 'pd'
    ? (channelCost(s, step, m, 1) <= s.energy ? step : undefined)
    : s.collapses === 0 && bought < 8
    ? CHANNELS.filter((c) => !game.channelLocked(c.id))
        .map((c) => ({ id: c.id, cost: channelCost(s, c.id, m, 1) }))
        .filter((x) => x.cost <= s.energy)
        .sort((a, b) => a.cost - b.cost)[0]?.id
    : undefined;
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Reactions</h2>
          <div class="sub">{s.channels.source ? 'Each step feeds the next. Hydrogen is unlimited.' : 'Tap the chamber to fire bunches. Levels fuse more per bunch.'}</div>
        </div>
        <div class="row" style={{ gap: '6px' }}>
        {m.autoBuy && <AutoChip k="autoBuy" label="Auto" />}
        {!guided && <div class="seg">
          {([1, 10, 0] as const).map((v) => (
            <button key={v} class={mode === v ? 'on' : ''} onClick={() => game.setSetting('buyMode', v)}>
              {v === 0 ? 'MAX' : `×${v}`}
            </button>
          ))}
        </div>}
        </div>
      </div>
      {stocks.length > 0 && (
        <div class="chips">
          {stocks.map((k) => <IsoChip key={k} iso={k} n={s.stocks[k]} />)}
        </div>
      )}
      {!guided && <UlamBar />}
      {ERAS.map((era) => {
        const list = CHANNELS.filter((c) => c.era === era.id && shown.has(c.id));
        if (!list.length) return null;
        const folded = s.settings.fold.includes(era.id);
        const toggle = () => game.setSetting('fold', folded ? s.settings.fold.filter((x) => x !== era.id) : [...s.settings.fold, era.id]);
        const canBuy = folded && list.some((c) => !game.channelLocked(c.id) && channelCost(s, c.id, m, 1) <= s.energy);
        const income = list.reduce((a, c) => a + (game.rate.reactions[c.id] ?? 0) * c.q, 0) * 1e6 * m.energy * discoveryMult(s);
        return (
          <section key={era.id}>
            {era.id !== 'beam' && (
              <button class={`era-h ${folded ? 'folded' : ''}`} onClick={toggle} aria-expanded={!folded}>
                <i class="chev" />
                <b>{era.name}</b>
                {folded ? <span class="num">{list.length} · +{fmtEnergy(Math.max(0, income))}/s</span> : <span>{era.blurb}</span>}
                {canBuy && <i class="sdot" />}
              </button>
            )}
            {!folded && list.map((c) => <ChannelCard key={c.id} def={c} nudge={c.id === nudgeId} advise={!guided} />)}
            {!folded && era.id === 'silicon' && (s.discovered.includes('Ni') || coreMass(s) > 0) && <IronCore />}
            {!folded && era.id === 'actinides' && <OkloPanel />}
          </section>
        );
      })}
      {hidden > 0 && <div class="more-locked">+{hidden} more reaction{hidden > 1 ? 's' : ''} to discover</div>}
    </>
  );
}

/** The Iron Wall: the core everything climbs to, and what it costs to keep it. */
function IronCore() {
  const s = game.s;
  const m = computeMods(s);
  const M = coreMass(s);
  const r = M / CHANDRA;
  const share = photoShare(s, m);
  const bonus = coreBonus(s, m);
  return (
    <div class={`card iron ${r >= 1 ? 'crit' : ''}`} style={{ '--accent': '#e8590c' }}>
      <div class="ico"><img src={nucleusDataUrl(26, 30, 7)} alt="" /></div>
      <div class="mid">
        <div class="name">Iron Core<Why id="ironwall" /> <span class="num" style={{ color: r >= 1 ? 'var(--red)' : 'var(--muted)', fontWeight: 600 }}>{M.toFixed(2)} / {CHANDRA} M☉</span></div>
        <div class="eq wrap">Iron is nuclear ash: the most tightly bound nucleus. Fusing it gives nothing back.</div>
        <div class="core-bar"><i style={{ width: `${Math.min(1, r) * 100}%` }} /><b style={{ left: '100%' }} /></div>
        <div class="stat core-stat">
          <span style={{ color: share > 0.01 ? 'var(--red)' : undefined }}>Photodisintegration −{Math.round(share * 100)}%{game.rate.photo > 0 ? ` (−${fmtEnergy(game.rate.photo)}/s)` : ''}</span>
          <span class="m">collapse ×{bonus.toFixed(2)} ✦</span>
        </div>
        <div class="warn">{r >= 1
          ? `Past the Chandrasekhar limit: the core is collapsing. Stellar Collapse now pays ×${1 + m.coreBonus} Stardust.`
          : `A heavier core gets hotter: gamma rays shatter iron back into helium, eating energy. Collapse near 1.44 M☉ for up to ×${1 + m.coreBonus} Stardust.`}</div>
      </div>
      <div />
    </div>
  );
}

/** The Oklo Pile's fuel: the uranium-235 stock, the reserve it leaves for the chains, and the Control Rods. */
function OkloPanel() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const [rods, setRods] = useState(false);
  const m = computeMods(s);
  const floor = s.oklo.reserve * s.oklo.top;
  const burn = Math.max(0, s.act.u235 - floor);
  const rodsOpen = featureOpen(s, 'rods');
  const q = stepResponse(s.rodPid, 'rods').q;
  return (
    <div class="card oklo" style={{ '--accent': '#b2f25c' }}>
      <div class="ico"><img src={nucleusDataUrl(92, 143, 4)} alt="" /></div>
      <div class="mid">
        <div class="name">Uranium-235 fuel<Why id="fission" /> <span class="num" style={{ color: 'var(--muted)', fontWeight: 600 }}>{fmtNum(s.act.u235)}</span></div>
        <div class="eq wrap">Every atom burned is gone from the actinium chain: protactinium, actinium and francium grow in from what's left.</div>
        <label class="reserve">
          <span>Reserve <b class="num">{Math.round(s.oklo.reserve * 100)}%</b> of your peak ({fmtNum(floor)})</span>
          <input type="range" min={0} max={1} step={0.05} value={s.oklo.reserve} aria-label="Uranium-235 reserve"
            onInput={(e) => game.setOkloReserve(Number((e.target as HTMLInputElement).value))} />
        </label>
        <div class="stat"><span>{burn > 0 ? `${fmtNum(burn)} above the reserve` : 'At the reserve: the pile is idle'}</span>{rodsOpen && <span class="m">rods ×{m.okloPower.toFixed(2)}</span>}</div>
        {rodsOpen && (
          <>
            <button class={`btn ${rods ? 'on' : ''}`} style={{ marginTop: '6px' }} onClick={() => setRods(!rods)} aria-expanded={rods}>{rods ? 'Close' : `Control Rods · loop ${Math.round(q * 100)}%`}</button>
            {rods && <PidPanel plant="rods" />}
          </>
        )}
      </div>
      <div />
    </div>
  );
}

function IsoChip({ iso, n }: { iso: Iso; n: number }) {
  const d = ISOTOPES[iso];
  return (
    <span class="chip">
      <img src={nucleusDataUrl(d.z, d.n, 8)} alt="" />
      <span class="l">{d.label}</span>
      <span class="num">{fmtNum(n)}</span>
    </span>
  );
}

/** Beam current in amps with SI prefix; the game's base unit is 1 mA. */
function fmtCurrent(mA: number): string {
  const units: [number, string][] = [[1e21, 'EA'], [1e18, 'PA'], [1e15, 'TA'], [1e12, 'GA'], [1e9, 'MA'], [1e6, 'kA'], [1e3, 'A'], [1, 'mA']];
  if (mA >= 1e24) return `${fmtNum(mA / 1e3)} A`;
  for (const [d, u] of units) if (mA >= d) return `${(mA / d).toFixed(mA / d < 10 ? 2 : mA / d < 100 ? 1 : 0)} ${u}`;
  return `${mA.toFixed(2)} mA`;
}

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** Short wait label for a buy button: 45s, 12m, 3h, 2d. */
function waitLabel(sec: number): string {
  if (sec < 60) return `${Math.ceil(sec)}s`;
  if (sec < 3600) return `${Math.ceil(sec / 60)}m`;
  if (sec < 86400 * 2) return `${Math.ceil(sec / 3600)}h`;
  return `${Math.ceil(sec / 86400)}d`;
}

function BuyButton({ def, ok, wait, lvl, count, cost, fill, nudge }: {
  def: ChannelDef; ok: boolean; wait: number; lvl: number; count: number; cost: number; fill: number; nudge?: boolean;
}) {
  return (
    <button class={`buy ${ok ? 'ok' : 'saving'} ${nudge ? 'nudge' : ''}`} style={{ '--fill': fill }} onClick={() => game.buyChannel(def.id)}>
      <span class="x">{ok || !isFinite(wait) ? (lvl === 0 ? 'Build' : `+${count} lv`) : `in ${waitLabel(wait)}`}</span>
      <span class="c num"><IconBolt color="currentColor" />{fmtEnergy(cost)}</span>
    </button>
  );
}

function ChannelCard({ def, nudge, advise }: { def: ChannelDef; nudge?: boolean; advise?: boolean }) {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  const lvl = s.channels[def.id];
  // pop the level badge only when the level changes while the card is on screen
  const prevLvl = useRef(lvl);
  const popUntil = useRef(0);
  if (prevLvl.current !== lvl) { popUntil.current = performance.now() + 400; prevLvl.current = lvl; }
  const popping = performance.now() < popUntil.current;
  const locked = game.channelLocked(def.id);
  const accent = hex(def.color);

  if (locked) {
    if (def.id === 'spall' && !m.spallation) {
      // keep the spallation teaser mysterious until Cosmic Rays is bought
      return (
        <div class="card locked" style={{ '--accent': accent }}>
          <div class="ico"><span style={{ fontSize: '22px' }}>?</span></div>
          <div class="mid">
            <div class="name">???</div>
            <div class="eq">Some light elements can't be made in stars…</div>
            <div class="warn">Needs the Cosmic Rays star (Cosmos)</div>
          </div>
          <div />
        </div>
      );
    }
    return (
      <div class="card locked" style={{ '--accent': accent }}>
        <div class="ico lock"><IconLock /></div>
        <div class="mid">
          <div class="name">{def.name}</div>
          <div class="eq">{def.eq}</div>
          <div class="warn">Unlocks: {def.unlockText}</div>
        </div>
        <div />
      </div>
    );
  }

  const mode = s.settings.buyMode;
  const count = mode === 0 ? Math.max(1, maxAffordable(s, def.id, m)) : mode;
  const cost = channelCost(s, def.id, m, count);
  const ok = cost <= s.energy;
  const outIso = (Object.keys(def.outputs)[0] as Iso | undefined) ?? 'p';
  const oi = ISOTOPES[outIso];
  const barrier = barrierOf(def.id, m);
  const blocked = def.id !== 'source' && !def.stellar && lvl > 0 && c.beam < barrier;
  const rx = game.rate.reactions[def.id] ?? 0;
  const ePerS = rx * def.q * 1e6 * m.energy * discoveryMult(s);
  const util = game.rate.util[def.id];
  // before the Ion Source, show what one hand-fired bunch is worth (matches tapBunch: 0.6 s of production)
  const perTap = s.channels.source === 0 && def.id !== 'source'
    ? channelCapacity(s, def.id, m, c, true) * 0.6 * m.tap * def.q * 1e6 * m.energy * discoveryMult(s) : 0;
  const starvedOf = Object.keys(def.inputs).map((k) => ISOTOPES[k as Iso].label).join(' + ');
  const starved = lvl > 0 && !blocked && util !== undefined && util < 0.9 && starvedOf;
  const ms = nextMilestone(lvl);
  const mileP = (lvl % MILESTONE_EVERY) / MILESTONE_EVERY;
  // saving up: the button fills toward the cost, and says how long the wait is
  const fill = ok ? 1 : Math.max(0, Math.min(1, s.energy / cost));
  const wait = !ok && game.rate.energy > 0 ? (cost - s.energy) / game.rate.energy : Infinity;
  const adv = advise ? game.advice : undefined;
  const a = adv?.per[def.id];
  const isBest = adv?.best === def.id && a && isFinite(a.payback);
  const isGoal = adv?.goal === def.id && a && a.goal > 0;
  const goalPct = isGoal && adv?.baseGoal ? (a!.goal / adv.baseGoal) * 100 : 0;

  const compact = game.compactCards() && game.cardOpen.value !== def.id;
  const expanded = game.compactCards() && !compact;
  // tap anywhere but the buy button to see (or fold away) the full card
  const onCard = game.compactCards() ? (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.buy')) game.toggleCard(def.id); } : undefined;
  const mainStat = def.id === 'source'
    ? (lvl === 0 ? 'Idle income: fires bunches for you' : `Beam ${fmtCurrent(beamCurrent(s, m))}`)
    : s.channels.source === 0 && lvl > 0 ? `≈ +${fmtEnergy(perTap)} per tap`
    : lvl === 0 ? `Q ${def.q >= 0 ? '+' : '−'}${fmtMeV(Math.abs(def.q))} · ${def.stellar ? 'burns in the star' : `beam ≥ ${barrier.toFixed(2)} MeV`}`
    : `${ePerS >= 0 ? '+' : '−'}${fmtEnergy(Math.abs(ePerS))}/s`;

  if (compact) {
    return (
      <div id={`ch-${def.id}`} class={`card compact ${isGoal ? 'is-goal' : isBest ? 'is-best' : ''}`} style={{ '--accent': accent }}
        onClick={onCard} role="button" aria-expanded={false} aria-label={`${def.name}: show details`}>
        <div class="ico">
          <img src={nucleusDataUrl(oi.z, oi.n, 9)} alt="" />
          <span key={lvl} class={`lv num ${popping ? 'pop' : ''}`} style={{ borderColor: accent }}>Lv {lvl}</span>
        </div>
        <div class="mid">
          <div class="name">
            <span class="nm">{def.name}</span>
            {CH_WHY[def.id] && <Why id={CH_WHY[def.id]!} />}
            {isGoal && <span class="mk goal" title={`Next element: ${adv!.target}`}>★</span>}
            {isBest && <span class="mk best" title="Best value">⚡</span>}
          </div>
          <div class={`stat ${lvl === 0 ? 'dim' : ''}`}><span>{mainStat}</span></div>
          {blocked ? <div class="warn bad">Beam too low: needs {barrier.toFixed(2)} MeV<Why id="barrier" /></div>
            : starved ? <div class="warn">{def.side ? 'Side branch' : 'Input-starved'} · {Math.round((util ?? 0) * 100)}%</div>
            : <div class="mile"><i style={{ width: `${mileP * 100}%` }} /></div>}
        </div>
        <BuyButton def={def} ok={ok} wait={wait} lvl={lvl} count={count} cost={cost} fill={fill} nudge={nudge} />
      </div>
    );
  }

  return (
    <div id={`ch-${def.id}`} class={`card ${expanded ? 'expanded' : ''} ${isGoal ? 'is-goal' : isBest ? 'is-best' : ''}`} style={{ '--accent': accent }}
      onClick={onCard} role={expanded ? 'button' : undefined} aria-expanded={expanded || undefined}>
      {(isBest || isGoal) && (
        <div class="tags">
          {isGoal && <span class="tag t-goal">★ Next element: {adv!.target}</span>}
          {isBest && <span class="tag t-best">⚡ Best value</span>}
        </div>
      )}
      <div class="ico">
        <img src={nucleusDataUrl(oi.z, oi.n, 9)} alt="" />
        <span key={lvl} class={`lv num ${popping ? 'pop' : ''}`} style={{ borderColor: accent }}>Lv {lvl}</span>
      </div>
      <div class="mid">
        <div class="name">{def.name}{CH_WHY[def.id] && <Why id={CH_WHY[def.id]!} />}</div>
        <div class="eq">{def.eq}</div>
        {def.id === 'source' && lvl === 0 ? (
          <div class="stat"><span class="m">Fires bunches automatically: idle income</span></div>
        ) : def.id === 'source' ? (
          <div class="stat"><span>Beam {fmtCurrent(beamCurrent(s, m))}</span><span class="m">all reactions ×{fmtNum(beamCurrent(s, m), true)}</span></div>
        ) : s.channels.source === 0 && lvl > 0 ? (
          <div class="stat"><span>≈ +{fmtEnergy(perTap)} per tap</span><span class="m">no beam yet</span></div>
        ) : lvl === 0 ? (
          <div class="stat"><span class="m">Q {def.q >= 0 ? '+' : '−'}{fmtMeV(Math.abs(def.q))} each</span><span class="m">{def.stellar ? 'burns in the star, no beam needed' : `beam ≥ ${barrier.toFixed(2)} MeV`}</span></div>
        ) : (
          <div class="stat">
            <span>{ePerS >= 0 ? '+' : '−'}{fmtEnergy(Math.abs(ePerS))}/s</span>
            <span class="m">{fmtNum(rx, true)} rx/s</span>
          </div>
        )}
        {blocked && <div class="warn bad">Beam {c.beam.toFixed(2)} MeV &lt; {barrier.toFixed(2)} MeV barrier: upgrade the collider</div>}
        {starved && <div class="warn">{def.side
          ? <>Side branch ({Math.round((util ?? 0) * 100)}%): lives on a minor isotope, so it takes at most {Math.round(SIDE_SHARE * 100)}% of the {starvedOf}</>
          : <>Input-starved ({Math.round((util ?? 0) * 100)}%): needs more {starvedOf}</>}</div>}
        {def.id === 'spall' && lvl > 0 && s.stocks.o16 < 1 && <div class="warn">No target: make some ¹⁶O with Alpha Capture</div>}
        {def.q < 0 && lvl > 0 && <div class="warn">Endothermic: costs {fmtMeV(-def.q)} per reaction</div>}
        {isGoal && <div class="adv to-goal">{!adv!.baseGoal || goalPct >= 1e5
          ? `${lvl === 0 ? 'Build it' : 'Level it'} to start making ${adv!.target}`
          : `Next level: ${adv!.target} production ${goalPct >= 1000 ? `×${fmtNum(1 + goalPct / 100, true)}` : `+${goalPct < 10 ? goalPct.toFixed(1) : Math.round(goalPct)}%`}`}</div>}
        {isBest && <div class="adv to-best">Next level: +{fmtEnergy(a!.gain)}/s, pays back in {fmtTime(a!.payback)}</div>}
        <div class="mile-row">
          <div class="mile"><i style={{ width: `${mileP * 100}%` }} /></div>
          <span class="num">×2 @ Lv {ms}</span>
        </div>
      </div>
      <BuyButton def={def} ok={ok} wait={wait} lvl={lvl} count={count} cost={cost} fill={fill} nudge={nudge} />
    </div>
  );
}

/** Stanisław Ulam on the Reactor tab: a pointer to him before he joins, his buttons after. */
function UlamBar() {
  const s = game.s;
  const lvl = s.scientists.ulam ?? 0;
  if (lvl === 0) {
    if (!s.discovered.includes('He') || s.lab) return null;
    return (
      <button class="ulam teaser" onClick={() => { game.labView = 'staff'; game.openTab('lab'); }}>
        <span class="face">SU</span>
        <span class="grow">Not sure what to buy? <b>Stanisław Ulam</b> can measure what each reaction is worth. Recruit him in the Lab for 5 quarks.</span>
      </button>
    );
  }
  if (lvl < 3) return null;
  const aim = lvl >= 4 ? s.settings.advisorAim : 'energy';
  const adv = game.advice;
  const pick = aim === 'element' && adv.goal ? adv.goal : adv.best;
  const p = game.plan;
  const name = (id: ChannelId) => CHANNEL_BY_ID[id].name;
  return (
    <div class="ulam">
      <div class="row ulam-row">
        <span class="face">SU</span>
        <button class={`btn ${pick ? 'on' : ''}`} onClick={() => game.buyBest()}>
          Buy best {aim === 'element' ? '★' : '⚡'}{pick && <span class="s"> · {name(pick)}</span>}
        </button>
        {lvl >= 4 && (
          <div class="seg">
            <button class={aim === 'energy' ? 'on' : ''} onClick={() => game.setSetting('advisorAim', 'energy')}>⚡ Income</button>
            <button class={aim === 'element' ? 'on' : ''} onClick={() => game.setSetting('advisorAim', 'element')}>★ {adv.target ?? 'Element'}</button>
          </div>
        )}
      </div>
      {p && p.ids.length > 0 && (
        <div class="ulam-plan">
          <div class="grow">
            Plan: {p.ids.map(name).join(' → ')} for <b class="num">{fmtEnergy(p.cost)}</b>
            {p.target && isFinite(p.etaNow) && <>. {p.target} in <b class="num">{fmtTime(p.etaNow)}</b>{isFinite(p.etaAfter) && p.etaAfter < p.etaNow * 0.995 && <> → <b class="num" style={{ color: 'var(--mint)' }}>{fmtTime(p.etaAfter)}</b></>}</>}.
          </div>
          <button class={`btn ${p.cost <= s.energy ? 'on' : ''}`} onClick={() => game.buyPlan()}>Buy plan</button>
        </div>
      )}
    </div>
  );
}
