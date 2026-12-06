import { useState } from 'preact/hooks';
import { FOCUS_MAX, HOLD_BEST, PID_RANGE, focusMult, holdDrift, steeringOpen, stepResponse, type Pid, type Plant } from '../core/steering';
import { RUNG, nextRung } from '../data/ladder';
import { game } from '../game';
import { LockedTeaser } from './star';
import { Why } from './explain';

/**
 * Beam steering on the Collider tab: how far the orbit has drifted, what centring is worth,
 * and the PID loop that holds it.
 */
export function SteeringCard() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const [open, setOpen] = useState(false);
  if (!steeringOpen(s)) {
    const main = s.lab ? s.lab.main : s;
    return nextRung(main)?.feature === 'steering' ? <div style={{ marginTop: '10px' }}><LockedTeaser rung={RUNG.steering} collapses={main.collapses} /></div> : null;
  }
  const off = Math.round(s.orbit * 100);
  const hold = Math.round(holdDrift(s) * 100);
  const f = focusMult(s);
  const q = stepResponse(s.pid).q;
  return (
    <div class="steer-card">
      <div class="row">
        <div class="grow">
          <div class="st-k">Beam steering<Why id="steering" /></div>
          <div class="st-v">
            Orbit <b class="num" style={{ color: off < 15 ? 'var(--mint)' : off < 50 ? 'var(--text)' : 'var(--amber)' }}>{off}%</b> off centre
            <span class="dot-sep">·</span>focus <b class="num">×{f.toFixed(2)}</b> lumi
          </div>
        </div>
        <button class={`btn ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Close' : 'Tune loop'}</button>
      </div>
      <div class="orbit-meter" aria-hidden="true">
        <i class="hold" style={{ left: `${hold}%` }} />
        <i class="cur" style={{ left: `${off}%` }} />
      </div>
      <div class="st-hint">
        Drag on the ring toward its centre to steer the beam back (up to ×{(1 + FOCUS_MAX).toFixed(1)} luminosity).
        Your PID loop holds it at <b>{hold}%</b>{q < 0.98 ? ': tune it to hold it closer.' : ', as close as the monitors allow.'}
      </div>
      {open && <PidPanel plant="beam" />}
    </div>
  );
}

const W = 300, H = 120, PAD = 6;

/** The tuning panel: the loop's step response and its three gains. Shared by beam steering and the Control Rods. */
export function PidPanel({ plant = 'beam' }: { plant?: Plant }) {
  const s = game.s;
  const rods = plant === 'rods';
  const p = rods ? s.rodPid : s.pid;
  const r = stepResponse(p, plant);
  const thing = rods ? 'the pile' : 'the beam';
  // y range: 0 .. max(1.6, peak) so overshoot is visible
  const top = Math.max(1.5, ...r.y.map((v) => Math.min(v, 3)));
  const sx = (i: number) => PAD + (i / (r.y.length - 1)) * (W - PAD * 2);
  const sy = (v: number) => H - PAD - (Math.max(-0.2, Math.min(v, top)) / top) * (H - PAD * 2);
  const path = r.y.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
  const band = [sy(1.05), sy(0.95)];
  const qPct = Math.round(r.q * 100);
  const verdict = !r.stable ? (rods ? 'Unstable: the power is oscillating. Lower Kp or Ki, or add Kd.' : 'Unstable: the beam is swinging into the wall. Lower Kp or Ki, or add Kd.')
    : r.overshoot > 0.2 ? (rods ? 'Too much overshoot: power surges past the setpoint. Add Kd or lower Kp.' : 'Too much overshoot: the beam swings past centre. Add Kd or lower Kp.')
    : r.settle >= 7.9 ? 'Too slow: it never settles. Raise Kp, and Ki to clear the offset.'
    : qPct >= 98 ? 'Textbook. Fast, settled, barely any overshoot.'
    : qPct >= 75 ? 'Good loop. A little more tuning will hold the beam tighter.'
    : `It works, but it's sluggish or ringing. Keep tuning ${thing}.`;
  return (
    <div class="pid">
      <svg viewBox={`0 0 ${W} ${H}`} class="pid-plot" role="img" aria-label={`Step response, quality ${qPct}%`}>
        <rect x={PAD} y={band[0]} width={W - PAD * 2} height={band[1] - band[0]} fill="rgba(124,242,200,0.08)" />
        <line x1={PAD} x2={W - PAD} y1={sy(1)} y2={sy(1)} stroke="rgba(124,242,200,0.6)" stroke-dasharray="4 4" />
        <line x1={PAD} x2={W - PAD} y1={sy(0)} y2={sy(0)} stroke="rgba(120,150,255,0.25)" />
        <path d={path} fill="none" stroke={r.stable ? 'var(--cyan)' : 'var(--red)'} stroke-width="2" stroke-linejoin="round" />
        <text x={W - PAD - 2} y={sy(1) - 4} text-anchor="end" class="lbl">setpoint</text>
        <text x={PAD + 4} y={PAD + 10} class="lbl">8 s step response</text>
      </svg>
      <div class="pid-stats">
        <span>Overshoot <b class="num">{r.stable ? `${Math.round(r.overshoot * 100)}%` : '—'}</b></span>
        <span>Settles <b class="num">{r.stable && r.settle < 7.9 ? `${r.settle.toFixed(1)} s` : '—'}</b></span>
        <span>Quality <b class="num" style={{ color: qPct >= 90 ? 'var(--mint)' : qPct >= 50 ? 'var(--text)' : 'var(--amber)' }}>{qPct}%</b></span>
      </div>
      <div class="pid-verdict">{verdict}</div>
      {(['kp', 'ki', 'kd'] as const).map((k) => <Gain key={k} k={k} v={p[k]} plant={plant} />)}
      <div class="pid-foot">
        {rods
          ? <>Rod drive, delayed-neutron precursors and an ion chamber in a loop. Delayed neutrons (0.65% of them, seconds late) are why a reactor can be controlled at all. At 100% the pile runs ×3 as hard.</>
          : <>Corrector magnet, power supply and beam position monitor (with a 0.25 s readout lag) in a loop.
            At 100% the loop holds the orbit at {Math.round((1 - HOLD_BEST) * 100)}% off centre, online and offline.</>}
      </div>
    </div>
  );
}

const NAMES: Record<keyof Pid, [string, string]> = {
  kp: ['Kp', 'Proportional: push back harder the further off it is'],
  ki: ['Ki', 'Integral: clear the offset that P alone leaves'],
  kd: ['Kd', 'Derivative: brake as it closes in, to stop overshoot'],
};

function Gain({ k, v, plant }: { k: keyof Pid; v: number; plant: Plant }) {
  const [lo, hi, step] = PID_RANGE[k];
  const [name, help] = NAMES[k];
  return (
    <label class="gain">
      <span class="gn"><b>{name}</b><small>{help}</small></span>
      <span class="gs">
        <button class="nud" aria-label={`Lower ${name}`} onClick={(e) => { e.preventDefault(); game.setPid({ [k]: v - step }, plant); }}>−</button>
        <input type="range" min={lo} max={hi} step={step} value={v} aria-label={name}
          onInput={(e) => game.setPid({ [k]: Number((e.target as HTMLInputElement).value) }, plant)} />
        <button class="nud" aria-label={`Raise ${name}`} onClick={(e) => { e.preventDefault(); game.setPid({ [k]: v + step }, plant); }}>+</button>
        <b class="num gv">{v.toFixed(2)}</b>
      </span>
    </label>
  );
}
