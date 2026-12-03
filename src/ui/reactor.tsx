import { fmtEnergy, fmtMeV, fmtNum } from '../core/format';
import {
  barrierOf, beamCurrent, channelCost, colliderStats, computeMods, discoveryMult, maxAffordable,
  MILESTONE_EVERY, nextMilestone,
} from '../core/rules';
import { CHANNELS, type ChannelDef } from '../data/channels';
import { ISOTOPES, ISO_LIST, type Iso } from '../data/isotopes';
import { game } from '../game';
import { nucleusDataUrl } from '../render/textures';
import { IconBolt } from './icons';

export function ReactorPanel() {
  game.version.value;
  const s = game.s;
  const mode = s.settings.buyMode;
  const stocks = ISO_LIST.filter((k) => k !== 'p' && s.stocks[k] >= 1);
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Reactions</h2>
          <div class="sub">Each step feeds the next. Hydrogen is unlimited.</div>
        </div>
        <div class="seg">
          {([1, 10, 0] as const).map((v) => (
            <button key={v} class={mode === v ? 'on' : ''} onClick={() => game.setSetting('buyMode', v)}>
              {v === 0 ? 'MAX' : `×${v}`}
            </button>
          ))}
        </div>
      </div>
      {stocks.length > 0 && (
        <div class="chips">
          {stocks.map((k) => <IsoChip key={k} iso={k} n={s.stocks[k]} />)}
        </div>
      )}
      {CHANNELS.map((c) => <ChannelCard key={c.id} def={c} />)}
    </>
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

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

function ChannelCard({ def }: { def: ChannelDef }) {
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  const lvl = s.channels[def.id];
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
        <div class="ico">🔒</div>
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
  const blocked = def.id !== 'source' && lvl > 0 && c.beam < barrier;
  const rx = game.rate.reactions[def.id] ?? 0;
  const ePerS = rx * def.q * 1e6 * m.energy * discoveryMult(s);
  const util = game.rate.util[def.id];
  const starvedOf = Object.keys(def.inputs).map((k) => ISOTOPES[k as Iso].label).join(' + ');
  const starved = lvl > 0 && !blocked && util !== undefined && util < 0.9 && starvedOf;
  const ms = nextMilestone(lvl);
  const mileP = (lvl % MILESTONE_EVERY) / MILESTONE_EVERY;

  return (
    <div class="card" style={{ '--accent': accent }}>
      <div class="ico">
        <img src={nucleusDataUrl(oi.z, oi.n, 9)} alt="" />
        <span class="lv num" style={{ borderColor: accent }}>Lv {lvl}</span>
      </div>
      <div class="mid">
        <div class="name">{def.name}</div>
        <div class="eq">{def.eq}</div>
        {def.id === 'source' ? (
          <div class="stat"><span>Beam current {beamCurrent(s, m).toFixed(2)} mA</span><span class="m">feeds p-reactions</span></div>
        ) : lvl === 0 ? (
          <div class="stat"><span class="m">Q = {fmtMeV(def.q)} per reaction</span><span class="m">barrier {barrier.toFixed(2)} MeV</span></div>
        ) : (
          <div class="stat">
            <span>{ePerS >= 0 ? '+' : '−'}{fmtEnergy(Math.abs(ePerS))}/s</span>
            <span class="m">{fmtNum(rx, true)} rx/s</span>
          </div>
        )}
        {blocked && <div class="warn bad">Beam {c.beam.toFixed(2)} MeV &lt; {barrier.toFixed(2)} MeV barrier: upgrade the collider</div>}
        {starved && <div class="warn">Input-starved ({Math.round((util ?? 0) * 100)}%): needs more {starvedOf}</div>}
        {def.q < 0 && lvl > 0 && <div class="warn">Endothermic: costs {fmtMeV(-def.q)} per reaction</div>}
        <div class="mile" title={`×2 at level ${ms}`}><i style={{ width: `${mileP * 100}%` }} /></div>
      </div>
      <button class={`buy ${ok ? 'ok' : ''}`} onClick={() => game.buyChannel(def.id)}>
        <span class="x">{lvl === 0 ? 'Build' : `+${count} lv`}</span>
        <span class="c num"><IconBolt color="currentColor" />{fmtEnergy(cost)}</span>
      </button>
    </div>
  );
}
