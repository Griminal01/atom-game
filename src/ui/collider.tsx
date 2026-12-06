import { fmtEnergy, fmtNum } from '../core/format';
import { barrierOf, channelUnlocked, colliderStats, computeMods, placeLevelFor, power, sellValue, upgradeMaxAffordable } from '../core/rules';
import { useState } from 'preact/hooks';
import { CHANNELS } from '../data/channels';
import { COMP_BY_ID, COMPONENTS, RINGS, isIP, ringOf, type CompType } from '../data/components';
import type { PartAdvice } from '../core/advisor';
import { EngineerCard } from './engineer';
import { slotLabel } from '../core/engineer';
import { game } from '../game';
import { IconBolt } from './icons';
import { AutoChip } from './lab';
import { tutStep } from '../core/tutorial';
import { SteeringCard } from './steering';
import { Why } from './explain';

/** During the guided start, which slots the current step is about. */
function guideWants(sl: { t: string } | null): boolean {
  const step = tutStep(game.s)?.id;
  // an overheating ring: Cryo plants are the fix, so point at them
  if (sl?.t === 'cryo' && colliderStats(game.s, computeMods(game.s)).ratio > 1.02) return true;
  if (step === 'ring') return !!sl && (sl.t === 'dipole' || sl.t === 'rf');
  if (step === 'detector') return !sl;
  // the first research needs 100 Data: point at the detector while the wait is long,
  // but never so far that its heat overloads the ring
  if (step === 'lab') {
    if (!sl || sl.t !== 'detector' || game.s.data >= 100) return false;
    const c = colliderStats(game.s, computeMods(game.s));
    return c.ratio < 0.85 && (100 - game.s.data) / Math.max(c.dataRate, 1e-9) > 60;
  }
  return false;
}

/** A payback time, short: 45 s, 12 min, 3.5 h. */
function fmtSecs(t: number): string {
  if (!Number.isFinite(t)) return 'never';
  if (t < 90) return `${Math.max(1, Math.round(t))} s`;
  if (t < 5400) return `${Math.round(t / 60)} min`;
  if (t < 172800) return `${(t / 3600).toFixed(t < 36000 ? 1 : 0)} h`;
  return `${Math.round(t / 86400)} days`;
}

/** What a part's next levels are worth, in words: energy payback, or why there is none. */
function worth(a: PartAdvice, t: CompType, ratio: number): string {
  if (a.payback < Infinity) return fmtSecs(a.payback);
  if (a.gain < 0) return 'never: overheats the ring';
  if (t === 'detector') return `never: +${fmtNum(a.data, true)} Data/s instead`;
  if (t === 'cryo') return ratio < 1 ? 'never: the ring runs cool' : 'never';
  return 'never: no energy gain yet';
}

/** Three significant figures so values fit the compact stat boxes. */
const fmtMeV = (v: number) => (v < 1000 ? `${v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0)} MeV` : fmtEnergy(v * 1e6));

export function ColliderPanel() {
  game.version.value;
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  const sel = game.slot.value;
  const moving = game.moveFrom.value;
  // the next barrier the player is chasing
  const need = CHANNELS.filter((d) => d.id !== 'source' && channelUnlocked(s, d.id, m))
    .map((d) => ({ d, b: barrierOf(d.id, m) }))
    .filter((x) => x.b > c.beam)
    .sort((a, b) => a.b - b.b)[0];
  const two = s.rings > 1;
  const rv = two ? game.ringView.value : 0;
  const ring = RINGS[rv];
  const rs = c.rings[rv];
  // which part limits the ring on view
  const weak = rs.bend <= rs.accel ? 'Dipoles' : 'RF cavities';
  // the part advisor: what the next levels of each part are worth
  const adv = game.parts;
  const showAdv = !tutStep(s) && s.slots.filter((x) => x).length > 1;
  const bestP = adv.best !== undefined ? adv.per[adv.best] : undefined;
  const mode = s.settings.buyMode;

  return (
    <>
      <div class="sec-h">
        <div>
          <h2>{two ? 'Accelerator Complex' : 'Collider Ring'}<Why id="ring" /></h2>
          <div class="sub">{two ? 'Booster → Synchrotron. Tap a slot here or on a ring.' : 'Tap a slot here or on the ring. Neighbours matter.'}</div>
        </div>
        {m.autoUpgrade && <AutoChip k="autoUpgrade" label="Auto" />}
      </div>
      <div class="stats">
        <div class={`stat-box ${need ? 'warn' : ''}`}>
          <div class="k">Beam</div>
          <div class="v num">{fmtMeV(c.beam)}</div>
        </div>
        <div class="stat-box">
          <div class="k">Lumi</div>
          <div class="v num">×{fmtNum(c.lumi, true)}</div>
        </div>
        <div class={`stat-box ${c.ratio > 1 ? 'bad' : ''}`}>
          <div class="k">Heat</div>
          <div class="v num" style={{ color: c.ratio > 1 ? 'var(--red)' : c.ratio > 0.85 ? 'var(--amber)' : undefined }}>{Math.round(c.ratio * 100)}%</div>
        </div>
        <div class="stat-box">
          <div class="k">Data</div>
          <div class="v num" style={{ color: 'var(--violet)' }}>{fmtNum(c.dataRate, true)}/s</div>
        </div>
      </div>
      <div class="stat-line">
        {need ? (
          <span style={{ color: 'var(--amber)' }}>
            <b style={{ color: 'inherit' }}>{need.d.name}</b> needs {fmtMeV(need.b)}.{' '}
            {two
              ? <>Beam = Booster {fmtMeV(Math.min(c.bend, c.accel))} × Synchrotron ×{fmtNum(c.boost, true)}: upgrade {weak} on the {ring.name}.</>
              : <>Beam is the lower of bending ({fmtMeV(c.bend)}) and acceleration ({fmtMeV(c.accel)}): upgrade {weak}.</>}
          </span>
        ) : two ? (
          <>Booster <b>{fmtMeV(Math.min(c.bend, c.accel))}</b> × Synchrotron <b>×{fmtNum(c.boost, true)}</b> · Cooling <b>{fmtNum(c.heat, true)}/{fmtNum(c.cooling, true)}</b>{c.ratio > 1 && <span style={{ color: 'var(--red)' }}> · overheating: output ×{c.eff.toFixed(2)}</span>}</>
        ) : (
          <>Bend <b>{fmtMeV(c.bend)}</b> · Accel <b>{fmtMeV(c.accel)}</b> · Cooling <b>{fmtNum(c.heat, true)}/{fmtNum(c.cooling, true)}</b>{c.ratio > 1 && <span style={{ color: 'var(--red)' }}> · overheating: output ×{c.eff.toFixed(2)}, quench risk</span>}</>
        )}
      </div>
      {two && (
        <div class="seg ring-seg">
          {RINGS.map((r, i) => (
            <button key={r.id} class={rv === i ? 'on' : ''} onClick={() => { game.ringView.value = i; game.slot.value = null; game.bump(); }}>
              {r.name}<span class="num">{i === 0 ? fmtMeV(Math.min(c.bend, c.accel)) : `×${fmtNum(c.boost, true)}`}</span>
            </button>
          ))}
        </div>
      )}
      {two && <div class="ring-blurb">{ring.blurb}{rv === 1 && ' Parts here cost more: bigger magnets for a bigger ring.'}</div>}
      <div class={`minis ${ring.n > 12 ? 'm16' : ''}`}>
        {s.slots.slice(ring.start, ring.start + ring.n).map((sl, k) => {
          const i = ring.start + k;
          const q = !!sl && sl.q > s.time;
          const def = sl ? COMP_BY_ID[sl.t] : null;
          return (
            <button
              key={i}
              class={`mini ${sel === i ? 'sel' : ''} ${q ? 'q' : ''} ${moving !== null && moving !== i ? 'target' : ''} ${sel !== i && guideWants(sl) ? 'hint' : ''} ${showAdv && adv.best === i ? 'best-buy' : ''}`}
              style={{ '--c': def?.css }}
              onClick={() => game.slotTapped(i)}
            >
              {isIP(i) && <span class="ip">IP</span>}
              {(c.slots[i]?.bonus ?? 1) > 1.01 && <span class="bn" />}
              <b>{def ? def.short : '+'}</b>
              {sl ? `Lv ${sl.l}` : `S${k + 1}`}
            </button>
          );
        })}
      </div>
      <div class="mini-legend"><span><i />neighbour bonus active</span><span><b style={{ color: 'var(--violet)', fontSize: '9px' }}>IP</b> = where the beams cross</span>{showAdv && bestP && <span><b style={{ color: 'var(--gold)', fontSize: '9px' }}>★</b> best buy</span>}</div>
      {showAdv && (
        <div class="part-adv">
          {bestP && adv.best !== undefined && s.slots[adv.best] ? (
            <button class="best" onClick={() => game.slotTapped(adv.best!)}>
              Best buy: <b>{COMP_BY_ID[s.slots[adv.best]!.t].name}</b> in {slotLabel(s, adv.best)}. +{bestP.n} Lv pays back in <b class="num">{fmtSecs(bestP.payback)}</b>.
            </button>
          ) : (
            <div class="best">No part's next levels add energy right now{c.ratio > 1 ? ': the ring is too hot. Add or upgrade Cryo.' : '.'}</div>
          )}
          <button class="btn" onClick={() => game.upgradeAll()}>Upgrade all<br /><span class="num">{mode === 0 ? 'MAX' : `×${mode}`}</span></button>
        </div>
      )}
      <EngineerCard />
      {moving !== null && (
        <div class="stat-box" style={{ marginBottom: '10px', borderColor: 'var(--cyan)' }}>
          <div class="row">
            <div class="grow s" style={{ color: 'var(--cyan)', fontSize: '12px' }}>Moving slot {moving + 1}: tap where it should go (swaps if occupied).</div>
            <button class="btn" onClick={() => { game.moveFrom.value = null; game.bump(); }}>Cancel</button>
          </div>
        </div>
      )}
      {sel !== null && <SlotDetail slot={sel} />}
      {sel === null && <div class="detail"><p style={{ margin: 0 }}>Select a slot. The top slot is the <b>interaction point (IP)</b>, where the beams cross. A detector there records double Data.</p></div>}
      <SteeringCard />
    </>
  );
}

function SlotDetail({ slot }: { slot: number }) {
  game.version.value;
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  const sl = s.slots[slot];
  const [sellAsk, setSellAsk] = useState<number | null>(null);
  if (!sl) {
    const ring = Math.max(0, ringOf(slot));
    const tut = !!tutStep(s);
    const mode = tut ? 1 : s.settings.buyMode;
    return (
      <div class="detail">
        <h3>Empty slot {slot - RINGS[ring].start + 1}{isIP(slot) ? ' · Interaction point' : ''}</h3>
        <p>Place a component. Placing more of the same type gets pricier.{mode !== 1 && ' The buy mode places it already levelled.'}</p>
        {!tut && <BuyMode label="Place at" mode={mode} />}
        <div class="opts">
          {(tutStep(s)?.id === 'detector' ? [...COMPONENTS.filter((d) => d.id === 'detector'), ...COMPONENTS.filter((d) => d.id !== 'detector')] : COMPONENTS).map((d) => {
            const lvl = placeLevelFor(s, d.id, mode, m, ring);
            const cost = game.placeCost(d.id, slot, lvl);
            const ok = cost <= s.energy;
            return (
              <button key={d.id} class={`opt ${ok ? 'ok' : ''} ${ok && ((d.id === 'detector' && tutStep(s)?.id === 'detector') || (d.id === 'cryo' && c.ratio > 1.02)) ? 'hint' : ''}`} style={{ '--c': d.css }} onClick={() => game.place(slot, d.id)}>
                <span class="sw" />
                <span>
                  <div class="n">{d.name}{lvl > 1 && <span class="lv"> · Lv {lvl}</span>}</div>
                  <div class="d">{d.desc}</div>
                </span>
                <span class="cost num">{fmtEnergy(cost)}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  const d = COMP_BY_ID[sl.t];
  const st = c.slots[slot];
  const mode = s.settings.buyMode;
  const n = mode === 0 ? Math.max(1, upgradeMaxAffordable(s, slot, m)) : mode;
  const cost = game.upgradeCost(slot, n);
  const ok = cost <= s.energy;
  const q = sl.q > s.time;
  const unit = sl.t === 'dipole' || sl.t === 'rf' ? ' MeV' : sl.t === 'cryo' ? ' cooling' : sl.t === 'detector' ? ' data/s' : ' lumi';
  const nextOut = (st.out * power(sl.l + n)) / power(sl.l);
  const asking = sellAsk === slot;
  const refund = sellValue(s, slot, m);
  const adv = tutStep(s) ? undefined : game.parts.per[slot];
  return (
    <div class="detail" style={{ borderColor: d.css }}>
      <div class="row">
        <div class="grow">
          <h3 style={{ color: d.css }}>{d.name} · Lv {sl.l}</h3>
        </div>
        <span class="pill">{s.rings > 1 ? `${RINGS[ringOf(slot)].name} ` : 'Slot '}{slot - RINGS[ringOf(slot)].start + 1}</span>
      </div>
      <p>{d.desc}</p>
      <div class="kv">
        <span>{d.stat}</span><span>{fmtNum(st.out, true)}{unit}</span>
        <span>{n > 1 ? `At Lv ${sl.l + n}` : 'Next level'}</span><span>{fmtNum(nextOut, true)}{unit}</span>
        <span>Neighbour bonus</span><span style={{ color: st.bonus > 1 ? 'var(--gold)' : undefined }}>×{st.bonus.toFixed(2)}</span>
        <span>Heat</span><span>{fmtNum(st.heat, true)}</span>
        {adv && adv.n === n && <><span>+{n} Lv pays back in</span><span style={{ color: adv.payback < Infinity ? 'var(--gold)' : 'var(--muted)' }}>{worth(adv, sl.t, c.ratio)}</span></>}
      </div>
      {q && (
        <button class="buy ok wide gold" style={{ marginBottom: '8px' }} onClick={() => game.vent(slot)}>QUENCHED: TAP TO VENT</button>
      )}
      {!tutStep(s) && <BuyMode label="Upgrade by" mode={mode} />}
      <div class="row">
        <button class={`buy wide grow ${ok ? 'ok' : ''} ${ok && guideWants(sl) ? 'nudge' : ''}`} onClick={() => game.upgrade(slot)}>
          <span class="x">{n > 1 ? `+${n} Lv` : 'Upgrade'}</span>
          <span class="c num"><IconBolt color="currentColor" />{fmtEnergy(cost)}</span>
        </button>
        <button class={`btn ${game.moveFrom.value === slot ? 'on' : ''}`} style={{ height: '48px' }} onClick={() => { game.moveFrom.value = game.moveFrom.value === slot ? null : slot; game.bump(); }}>
          Move
        </button>
        {!tutStep(s) && (
          <button class={`btn sell ${asking ? 'on' : ''}`} style={{ height: '48px' }} disabled={q} onClick={() => setSellAsk(asking ? null : slot)}>
            Sell
          </button>
        )}
      </div>
      {asking && (
        <div class="sell-ask">
          <p>Sell this {d.name} (Lv {sl.l}) for <b class="num">+{fmtEnergy(refund)}</b>? That's half of what it cost at today's prices. The slot is left empty.</p>
          <div class="row">
            <button class="buy ok wide grow red" onClick={() => { setSellAsk(null); game.sell(slot); }}>
              <span class="x">Sell</span><span class="c num"><IconBolt color="currentColor" />+{fmtEnergy(refund)}</span>
            </button>
            <button class="btn" style={{ height: '48px' }} onClick={() => setSellAsk(null)}>Keep</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The ×1 / ×10 / MAX switch: shared by placing and upgrading, so one choice covers both. */
function BuyMode({ label, mode }: { label: string; mode: 1 | 10 | 0 }) {
  const place = label === 'Place at';
  return (
    <div class="row up-mode">
      <span class="s">{label}</span>
      <div class="seg">
        {([1, 10, 0] as const).map((v) => (
          <button key={v} class={mode === v ? 'on' : ''} onClick={() => game.setSetting('buyMode', v)}>{v === 0 ? 'MAX' : place ? `Lv ${v}` : `×${v}`}</button>
        ))}
      </div>
    </div>
  );
}
