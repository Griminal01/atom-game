import { fmtEnergy, fmtNum } from '../core/format';
import { barrierOf, channelUnlocked, colliderStats, computeMods, power } from '../core/rules';
import { CHANNELS } from '../data/channels';
import { COMP_BY_ID, COMPONENTS, IP_SLOT } from '../data/components';
import { game } from '../game';
import { IconBolt } from './icons';

const fmtMeV = (v: number) => (v < 1000 ? `${v.toFixed(2)} MeV` : fmtEnergy(v * 1e6));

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

  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Collider Ring</h2>
          <div class="sub">Tap a slot here or on the ring. Neighbours matter.</div>
        </div>
      </div>
      <div class="stats">
        <div class={`stat-box ${need ? 'warn' : ''}`}>
          <div class="k">Beam energy</div>
          <div class="v num">{fmtMeV(c.beam)}</div>
          <div class="s">{need ? `${need.d.name} needs ${fmtMeV(need.b)}` : 'Bend ' + fmtMeV(c.bend) + ' · Accel ' + fmtMeV(c.accel)}</div>
        </div>
        <div class="stat-box">
          <div class="k">Luminosity</div>
          <div class="v num">×{c.lumi.toFixed(2)}</div>
          <div class="s">multiplies every reaction</div>
        </div>
        <div class={`stat-box ${c.ratio > 1 ? 'bad' : ''}`}>
          <div class="k">Heat</div>
          <div class="v num" style={{ color: c.ratio > 1 ? 'var(--red)' : undefined }}>{Math.round(c.ratio * 100)}%</div>
          <div class="s">{c.ratio > 1 ? `Overheating: output ×${c.eff.toFixed(2)}, quench risk` : `${fmtNum(c.heat, true)} / ${fmtNum(c.cooling, true)} cooling`}</div>
        </div>
        <div class="stat-box">
          <div class="k">Data</div>
          <div class="v num" style={{ color: 'var(--violet)' }}>{fmtNum(c.dataRate, true)}/s</div>
          <div class="s">from detectors</div>
        </div>
      </div>
      {need && (
        <div class="stat-box warn" style={{ marginBottom: '10px' }}>
          <div class="s" style={{ color: 'var(--amber)' }}>
            Beam energy is the lower of <b>bending</b> ({fmtMeV(c.bend)}) and <b>acceleration</b> ({fmtMeV(c.accel)}). Upgrade the weaker side: {c.bend <= c.accel ? 'Dipoles' : 'RF cavities'}.
          </div>
        </div>
      )}
      <div class="minis">
        {s.slots.map((sl, i) => {
          const q = !!sl && sl.q > s.time;
          const def = sl ? COMP_BY_ID[sl.t] : null;
          return (
            <button
              key={i}
              class={`mini ${sel === i ? 'sel' : ''} ${q ? 'q' : ''} ${moving !== null && moving !== i ? 'target' : ''}`}
              style={{ '--c': def?.css }}
              onClick={() => game.slotTapped(i)}
            >
              {i === IP_SLOT && <span class="ip">IP</span>}
              {(c.slots[i]?.bonus ?? 1) > 1.01 && <span class="bn" />}
              <b>{def ? def.short : '+'}</b>
              {sl ? `Lv ${sl.l}` : `S${i + 1}`}
            </button>
          );
        })}
      </div>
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
    </>
  );
}

function SlotDetail({ slot }: { slot: number }) {
  game.version.value;
  const s = game.s;
  const m = computeMods(s);
  const c = colliderStats(s, m);
  const sl = s.slots[slot];
  if (!sl) {
    return (
      <div class="detail">
        <h3>Empty slot {slot + 1}{slot === IP_SLOT ? ' · Interaction point' : ''}</h3>
        <p>Place a component. Placing more of the same type gets pricier.</p>
        <div class="opts">
          {COMPONENTS.map((d) => {
            const cost = game.placeCost(d.id);
            const ok = cost <= s.energy;
            return (
              <button key={d.id} class={`opt ${ok ? 'ok' : ''}`} style={{ '--c': d.css }} onClick={() => game.place(slot, d.id)}>
                <span class="sw" />
                <span>
                  <div class="n">{d.name}</div>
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
  const cost = game.upgradeCost(slot);
  const ok = cost <= s.energy;
  const q = sl.q > s.time;
  const unit = sl.t === 'dipole' || sl.t === 'rf' ? ' MeV' : sl.t === 'cryo' ? ' cooling' : sl.t === 'detector' ? ' data/s' : ' lumi';
  const nextOut = (st.out * power(sl.l + 1)) / power(sl.l);
  return (
    <div class="detail" style={{ borderColor: d.css }}>
      <div class="row">
        <div class="grow">
          <h3 style={{ color: d.css }}>{d.name} · Lv {sl.l}</h3>
        </div>
        <span class="pill">Slot {slot + 1}</span>
      </div>
      <p>{d.desc}</p>
      <div class="kv">
        <span>{d.stat}</span><span>{fmtNum(st.out, true)}{unit}</span>
        <span>Next level</span><span>{fmtNum(nextOut, true)}{unit}</span>
        <span>Neighbour bonus</span><span style={{ color: st.bonus > 1 ? 'var(--gold)' : undefined }}>×{st.bonus.toFixed(2)}</span>
        <span>Heat</span><span>{fmtNum(st.heat, true)}</span>
      </div>
      {q && (
        <button class="buy ok wide gold" style={{ marginBottom: '8px' }} onClick={() => game.vent(slot)}>QUENCHED: TAP TO VENT</button>
      )}
      <div class="row">
        <button class={`buy wide grow ${ok ? 'ok' : ''}`} onClick={() => game.upgrade(slot)}>
          <span class="x">Upgrade</span>
          <span class="c num"><IconBolt color="currentColor" />{fmtEnergy(cost)}</span>
        </button>
        <button class={`btn ${game.moveFrom.value === slot ? 'on' : ''}`} style={{ height: '48px' }} onClick={() => { game.moveFrom.value = game.moveFrom.value === slot ? null : slot; game.bump(); }}>
          Move
        </button>
      </div>
    </div>
  );
}
