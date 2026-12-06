/**
 * Animated "How it works" scenes. Each guide is a few beats; each beat is a small looping
 * SVG animation drawn from a clock, so the motion can show cause and effect (a nucleus
 * rolling back off the barrier, a neutron moving it one square right). With reduced motion
 * each beat shows one telling still frame instead.
 */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { EXPLAINER_BY_ID, knownExplainers, EXPLAINERS } from '../core/explainers';
import { game } from '../game';

// ------------------------------------------------------------------ timing helpers
const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0..1 progress of u through [a, b] */
const ph = (u: number, a: number, b: number) => cl((u - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const inOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const out = (x: number) => 1 - (1 - x) ** 2;
const inn = (x: number) => x * x;

const C = {
  p: '#ff5c8a', n: '#8ea2d8', cyan: '#5ce1ff', mint: '#7cf2c8', gold: '#ffd43b', amber: '#ffb14d',
  red: '#ff5a5a', violet: '#b28dff', text: '#e8ecff', muted: '#9ba3d6', dim: '#7c85bd', line: 'rgba(120,150,255,0.32)',
};

/** Seconds since the beat began, re-rendered each frame (a fixed frame with reduced motion). */
export function useClock(key: string, still: number): number {
  const calm = game.calmMotion();
  const [t, setT] = useState(calm ? still : 0);
  useEffect(() => {
    if (calm) { setT(still); return; }
    const t0 = performance.now();
    let raf = 0;
    const loop = () => { setT((performance.now() - t0) / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [key, calm]);
  return t;
}

// ------------------------------------------------------------------ drawing kit

/** A nucleus: Z protons and N neutrons packed in a golden-angle spiral. */
function Nuc({ x, y, z, n, r = 4.2, glow }: { x: number; y: number; z: number; n: number; r?: number; glow?: string }) {
  const total = z + n;
  const balls: JSX.Element[] = [];
  for (let i = total - 1; i >= 0; i--) {
    const isP = Math.floor(((i + 1) * z) / total) > Math.floor((i * z) / total);
    const d = r * 0.95 * Math.sqrt(i);
    const a = i * 2.39996;
    balls.push(<circle key={i} cx={x + d * Math.cos(a)} cy={y + d * Math.sin(a)} r={r} fill={isP ? 'url(#xp-p)' : 'url(#xp-n)'} />);
  }
  const R = r * (1 + Math.sqrt(total)) + 3;
  return (
    <g>
      {glow && <circle cx={x} cy={y} r={R + 4} fill={glow} opacity={0.25} filter="url(#xp-blur)" />}
      {balls}
    </g>
  );
}

function Label({ x, y, children, c = C.muted, size = 9, anchor = 'middle', o = 1, w = 500 }: {
  x: number; y: number; children: preact.ComponentChildren; c?: string; size?: number; anchor?: 'start' | 'middle' | 'end'; o?: number; w?: number;
}) {
  return <text x={x} y={y} fill={c} font-size={size} text-anchor={anchor} opacity={o} class="xp-t" font-weight={w}>{children}</text>;
}

/** A tap: finger dot with a ripple, `k` 0..1 through the ripple. */
function Tap({ x, y, k, c = C.text }: { x: number; y: number; k: number; c?: string }) {
  if (k <= 0 || k >= 1) return null;
  return (
    <g>
      <circle cx={x} cy={y} r={5 + 18 * out(k)} fill="none" stroke={c} stroke-width={2} opacity={1 - k} />
      <circle cx={x} cy={y} r={6} fill={c} opacity={0.85 * (1 - k * 0.6)} />
    </g>
  );
}

/** A wavy gamma ray from (x1,y1) to (x2,y2), drawn up to share k. */
function Gamma({ x1, y1, x2, y2, k = 1, c = C.gold }: { x1: number; y1: number; x2: number; y2: number; k?: number; c?: string }) {
  if (k <= 0) return null;
  const pts: string[] = [];
  const L = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  for (let d = 0; d <= L * k; d += 2) {
    const w = Math.sin(d / 3) * 3;
    pts.push(`${(x1 + ux * d - uy * w).toFixed(1)},${(y1 + uy * d + ux * w).toFixed(1)}`);
  }
  return <polyline points={pts.join(' ')} fill="none" stroke={c} stroke-width={1.5} />;
}

/** Horizontal meter with an optional dashed threshold. */
function Meter({ x, y, w, v, label, mark, c = C.cyan }: { x: number; y: number; w: number; v: number; label: string; mark?: number; c?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={6} rx={3} fill="rgba(120,150,255,0.15)" />
      <rect x={x} y={y} width={w * cl(v)} height={6} rx={3} fill={c} />
      {mark !== undefined && <line x1={x + w * mark} x2={x + w * mark} y1={y - 4} y2={y + 10} stroke={C.red} stroke-dasharray="2 2" stroke-width={1.5} />}
      <Label x={x} y={y - 4} anchor="start" size={8}>{label}</Label>
    </g>
  );
}

// ------------------------------------------------------------------ scenes
interface Scene { period: number[]; still: number[]; draw: (beat: number, u: number, t: number) => JSX.Element }

// --- the Coulomb barrier
const hill = (x: number) => (x <= 180 ? 140 - 80 / (1 + ((180 - x) / 26) ** 2) : 150);
const HILL_PATH = (() => {
  let d = 'M20,' + hill(20).toFixed(1);
  for (let x = 24; x <= 180; x += 4) d += ` L${x},${hill(x).toFixed(1)}`;
  return d + ' L184,152 L256,152 L262,64';
})();

const barrier: Scene = {
  period: [3.2, 3.4, 4.2],
  still: [1.4, 2.0, 2.6],
  draw: (beat, u) => {
    if (beat === 2) {
      const level = lerp(12, 92, inOut(ph(u, 0.2, 3.2)));
      const hills = [{ x: 60, h: 26, s: 'H', z: 1 }, { x: 150, h: 42, s: 'He', z: 2 }, { x: 240, h: 78, s: 'C', z: 6 }];
      return (
        <g>
          {hills.map((hl) => {
            const ok = level > hl.h;
            let d = `M${hl.x - 40},140`;
            for (let dx = -40; dx <= 40; dx += 4) d += ` L${hl.x + dx},${(140 - hl.h / (1 + (dx / 14) ** 2)).toFixed(1)}`;
            return (
              <g key={hl.s}>
                <path d={d} fill="none" stroke={ok ? C.mint : C.red} stroke-width={2.5} />
                <Label x={hl.x} y={156} c={C.text} size={11} w={700}>{hl.s}</Label>
                <Label x={hl.x} y={166} size={8}>{hl.z} proton{hl.z > 1 ? 's' : ''}</Label>
                {ok && <Label x={hl.x} y={140 - hl.h - 8} c={C.mint} size={9} w={700}>fuses</Label>}
              </g>
            );
          })}
          <line x1={16} x2={284} y1={140 - level} y2={140 - level} stroke={C.cyan} stroke-width={1.5} stroke-dasharray="5 3" />
          <Label x={18} y={136 - level} anchor="start" c={C.cyan} size={8}>beam energy</Label>
        </g>
      );
    }
    const fused = beat === 1 && u > 1.6;
    let bx: number;
    if (beat === 0) bx = u < 1.4 ? lerp(34, 138, out(ph(u, 0, 1.4))) : lerp(138, 34, inn(ph(u, 1.4, 2.9)));
    else bx = lerp(34, 214, inn(ph(u, 0, 1.6)) * 0.4 + ph(u, 0, 1.6) * 0.6);
    const by = bx > 182 ? 140 : hill(bx) - 9;
    const fk = ph(u, 1.6, 2.4);
    return (
      <g>
        <path d={HILL_PATH} fill="none" stroke={C.violet} stroke-width={2.5} />
        <Label x={160} y={46} c={C.violet} size={9} w={700}>Coulomb barrier</Label>
        <Label x={220} y={166} size={8}>target nucleus</Label>
        {beat === 0 && u > 1.0 && u < 2.0 && <Label x={bx} y={by - 16} c={C.red} size={9} w={700}>too slow</Label>}
        {!fused && <Nuc x={220} y={141} z={1} n={1} r={3.6} />}
        {!fused && <Nuc x={bx} y={by} z={1} n={0} r={3.6} glow={C.cyan} />}
        {fused && (
          <g>
            <circle cx={220} cy={141} r={8 + 40 * out(fk)} fill={C.gold} opacity={0.5 * (1 - fk)} />
            <Nuc x={220} y={141} z={2} n={1} r={3.6} glow={C.gold} />
            <Label x={220} y={120 - 24 * fk} c={C.gold} size={11} w={700} o={1 - ph(u, 2.6, 3.3)}>+ energy</Label>
          </g>
        )}
        <Meter x={20} y={20} w={100} v={beat === 0 ? 0.5 : 0.92} mark={0.8} label="beam energy vs barrier" c={beat === 0 ? C.amber : C.mint} />
      </g>
    );
  },
};

// --- tapping in rhythm
const BEAT = 0.8;
const rhythm: Scene = {
  period: [6.4, 6.4],
  still: [5.62, 3.7],
  draw: (beat, u) => {
    const taps = beat === 0 ? [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6].map((at) => ({ at, on: true }))
      : [0, 0.8, 1.6, 2.4, 3.2].map((at) => ({ at, on: true })).concat([{ at: 3.6, on: false }, { at: 4.8, on: true }, { at: 5.6, on: true }]);
    let combo = 0;
    let last: { at: number; on: boolean } | null = null;
    for (const tp of taps) if (u >= tp.at) { combo = tp.on ? combo + 1 : Math.floor(combo / 2); last = tp; }
    const pulse = Math.exp(-(u % BEAT) / 0.12);
    const since = last ? u - last.at : 9;
    return (
      <g>
        <circle cx={100} cy={78} r={44} fill={C.cyan} opacity={0.08 + 0.15 * pulse} filter="url(#xp-blur)" />
        <circle cx={100} cy={78} r={28 + 8 * pulse} fill="none" stroke={C.cyan} stroke-width={2.5} opacity={0.35 + 0.65 * pulse} />
        <circle cx={100} cy={78} r={14} fill={C.cyan} opacity={0.25 + 0.4 * pulse} />
        {last && <Tap x={100} y={78} k={since / 0.45} c={last.on ? C.mint : C.red} />}
        {last && since < 0.6 && <Label x={100} y={30} c={last.on ? C.mint : C.red} size={11} w={700}>{last.on ? 'on the beat' : 'off beat: combo halves'}</Label>}
        <Label x={222} y={58} size={9}>COMBO</Label>
        <Label x={222} y={88} c={C.gold} size={30} w={700}>{combo}</Label>
        <Label x={222} y={106} c={C.text} size={10}>tap ×{(1 + combo * 0.1).toFixed(1)}</Label>
        {/* timeline */}
        <line x1={20} x2={280} y1={146} y2={146} stroke={C.line} />
        {Array.from({ length: 9 }, (_, i) => <line key={i} x1={20 + i * 32.5} x2={20 + i * 32.5} y1={141} y2={151} stroke={C.dim} />)}
        {taps.filter((tp) => u >= tp.at).map((tp) => <circle key={tp.at} cx={20 + (tp.at / BEAT) * 32.5} cy={146} r={4} fill={tp.on ? C.mint : C.red} />)}
        <line x1={20 + (u / BEAT) * 32.5} x2={20 + (u / BEAT) * 32.5} y1={136} y2={156} stroke={C.cyan} stroke-width={1.5} />
        <Label x={150} y={166} size={8}>beam pulses →</Label>
      </g>
    );
  },
};

// --- building the ring
const SLOT = [{ s: 'Dipole', k: 'D', c: C.cyan }, { s: 'Quad', k: 'Q', c: C.violet }, { s: 'Cryo', k: '❄', c: C.mint }, { s: 'RF', k: 'RF', c: C.gold }, { s: 'RF', k: 'RF', c: C.gold }];
const sx = (i: number) => 22 + i * 54;
function heatColor(v: number): string {
  return v < 0.45 ? C.mint : v < 0.75 ? C.amber : C.red;
}
const ring: Scene = {
  period: [3, 4, 4.6],
  still: [1.2, 3.0, 2.6],
  draw: (beat, u) => {
    const heat = SLOT.map((_, i) => {
      if (beat === 0) return 0.3;
      if (beat === 1) {
        if (i === 2) return 0.05;
        const rise = 0.9 * ph(u, 0, 1.2);
        return i === 1 || i === 3 ? rise - 0.55 * ph(u, 1.4, 2.6) : rise;
      }
      if (i === 0) return u < 2.4 ? 0.6 + 0.4 * ph(u, 0, 1.2) : 1 - 0.6 * ph(u, 2.4, 3.4);
      return i === 2 ? 0.05 : 0.35;
    });
    const quenched = beat === 2 && u > 1.6 && u < 2.4;
    const flash = beat === 2 && u > 1.2 && u < 1.6 && Math.floor(u * 12) % 2 === 0;
    return (
      <g>
        {beat === 0 && [[0, 1, '+focus'], [3, 4, '+chain']].map(([a, b, l]) => {
          const x0 = sx(a as number) + 23, x1 = sx(b as number) + 23, mid = (x0 + x1) / 2;
          const k = (u * 0.8) % 1;
          const px = (1 - k) ** 2 * x0 + 2 * (1 - k) * k * mid + k * k * x1;
          const py = (1 - k) ** 2 * 46 + 2 * (1 - k) * k * 14 + k * k * 46;
          return (
            <g key={l as string}>
              <path d={`M${x0},46 Q${mid},14 ${x1},46`} fill="none" stroke={C.gold} stroke-width={2} opacity={0.8} />
              <circle cx={px} cy={py} r={3.5} fill={C.gold} filter="url(#xp-glow)" />
              <Label x={mid} y={20} c={C.gold} size={10} w={700}>{l}</Label>
            </g>
          );
        })}
        {beat === 1 && u > 1.4 && [0, 1, 2].map((j) => {
          const k = ((u - 1.4) * 0.9 + j / 3) % 1;
          return <ellipse key={j} cx={sx(2) + 23} cy={73} rx={20 + 60 * k} ry={16 + 22 * k} fill="none" stroke={C.mint} stroke-width={1.5} opacity={0.7 * (1 - k)} />;
        })}
        {SLOT.map((sl, i) => {
          const dead = i === 0 && quenched;
          const red = i === 0 && flash;
          return (
            <g key={i}>
              <rect x={sx(i)} y={50} width={46} height={46} rx={9} fill={dead ? '#1a1d33' : 'rgba(20,26,62,0.95)'} stroke={red ? C.red : dead ? '#444a70' : sl.c} stroke-width={2} />
              <Label x={sx(i) + 23} y={78} c={dead ? '#444a70' : sl.c} size={sl.k.length > 1 ? 13 : 15} w={700}>{sl.k}</Label>
              <Label x={sx(i) + 23} y={108} size={8}>{sl.s}</Label>
              {beat > 0 && (
                <g>
                  <rect x={sx(i) + 8} y={116} width={30} height={34} rx={3} fill="rgba(120,150,255,0.12)" />
                  <rect x={sx(i) + 8} y={150 - 34 * cl(heat[i])} width={30} height={34 * cl(heat[i])} rx={3} fill={heatColor(heat[i])} />
                </g>
              )}
            </g>
          );
        })}
        {beat > 0 && <Label x={8} y={164} anchor="start" size={8}>heat</Label>}
        {beat === 2 && quenched && <Label x={sx(0) + 23} y={40} c={C.red} size={10} w={700}>QUENCH</Label>}
        {beat === 2 && <Tap x={sx(0) + 23} y={73} k={ph(u, 1.9, 2.5)} />}
        {beat === 2 && u > 2.3 && u < 3.6 && [0, 1, 2, 3].map((j) => {
          const k = ph(u, 2.3 + j * 0.15, 3.3 + j * 0.15);
          return <circle key={j} cx={sx(0) + 14 + j * 6} cy={50 - 34 * k} r={4 + 6 * k} fill="#d8e0ff" opacity={0.5 * (1 - k)} />;
        })}
        {beat === 2 && u > 2.4 && u < 3.2 && <Label x={sx(0) + 23} y={40} c={C.mint} size={10} w={700}>vented</Label>}
      </g>
    );
  },
};

// --- the Hoyle resonance
const hoyle: Scene = {
  period: [3.6, 4.6, 2.8],
  still: [1.6, 2.2, 1.75],
  draw: (beat, u) => {
    if (beat === 2) {
      const k = ph(u, 0, 1.6);
      const hit = u >= 1.6;
      const bk = ph(u, 1.6, 2.4);
      return (
        <g>
          <circle cx={150} cy={80} r={34} fill="none" stroke={C.mint} stroke-width={10} opacity={0.12} />
          <circle cx={150} cy={80} r={24} fill="none" stroke={C.mint} stroke-width={2.5} />
          {!hit && <circle cx={150} cy={80} r={lerp(76, 24, k)} fill="none" stroke={C.cyan} stroke-width={2.5} opacity={cl(u / 0.2)} />}
          <Label x={150} y={84} c={C.mint} size={11} w={700}>¹²C*</Label>
          <Tap x={150} y={80} k={bk} />
          {hit && Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <circle key={i} cx={150 + Math.cos(a) * (26 + 50 * out(bk))} cy={80 + Math.sin(a) * (26 + 50 * out(bk))} r={3} fill={C.gold} opacity={1 - bk} />;
          })}
          {hit && <Label x={150} y={24} c={C.gold} size={14} w={700}>PERFECT</Label>}
          <Label x={150} y={160} size={9}>tap when the rings meet</Label>
        </g>
      );
    }
    const cx = beat === 0 ? 150 : 100;
    const meet = beat === 0 ? 1 : 0.8;
    const k = inOut(ph(u, 0, meet));
    const apart = beat === 0 ? ph(u, 2.2, 3.2) : 0;
    const jit = Math.sin(u * 70) * 1.6;
    const carbon = beat === 1 && u >= 1.6;
    const thirdK = beat === 1 ? inOut(ph(u, 0.8, 1.6)) : 0;
    return (
      <g>
        {u < meet && (
          <g>
            <Nuc x={lerp(cx - 90, cx - 12, k)} y={85} z={2} n={2} r={3.8} />
            <Nuc x={lerp(cx + 90, cx + 12, k)} y={85} z={2} n={2} r={3.8} />
          </g>
        )}
        {beat === 0 && u >= meet && u < 2.2 && (
          <g>
            <Nuc x={cx + jit} y={85} z={4} n={4} r={3.8} glow={C.red} />
            <Label x={cx} y={128} c={C.red} size={10} w={700}>⁸Be: unstable</Label>
          </g>
        )}
        {beat === 0 && u >= 2.2 && (
          <g>
            <Nuc x={cx - 12 - 70 * out(apart)} y={85} z={2} n={2} r={3.8} />
            <Nuc x={cx + 12 + 70 * out(apart)} y={85} z={2} n={2} r={3.8} />
            <Label x={cx} y={128} c={C.muted} size={10}>falls apart</Label>
          </g>
        )}
        {beat === 1 && u >= meet && !carbon && (
          <g>
            <Nuc x={cx + jit} y={85} z={4} n={4} r={3.8} glow={C.red} />
            <Nuc x={cx} y={lerp(8, 70, thirdK)} z={2} n={2} r={3.8} />
          </g>
        )}
        {carbon && (
          <g>
            <Nuc x={cx} y={85} z={6} n={6} r={3.8} glow={C.gold} />
            <Label x={cx} y={130} c={C.gold} size={11} w={700}>¹²C</Label>
          </g>
        )}
        {beat === 1 && (() => {
          const ly = (e: number) => 146 - e * 12;
          const dotY = u < 2.4 ? ly(7.65) : lerp(ly(7.65), ly(0), inOut(ph(u, 2.4, 3.0)));
          return (
            <g>
              <line x1={214} x2={262} y1={ly(0)} y2={ly(0)} stroke={C.text} stroke-width={2} />
              <Label x={266} y={ly(0) + 3} anchor="start" size={8}>0</Label>
              <line x1={214} x2={262} y1={ly(4.44)} y2={ly(4.44)} stroke={C.dim} stroke-width={1.5} />
              <Label x={266} y={ly(4.44) + 3} anchor="start" size={8}>4.44</Label>
              <line x1={214} x2={262} y1={ly(7.37)} y2={ly(7.37)} stroke={C.muted} stroke-dasharray="3 2" />
              <Label x={210} y={ly(7.37) + 6} anchor="end" size={7}>⁸Be+α</Label>
              <line x1={214} x2={262} y1={ly(7.65)} y2={ly(7.65)} stroke={C.gold} stroke-width={2.5} />
              <Label x={238} y={ly(7.65) - 6} c={C.gold} size={9} w={700}>Hoyle 7.65 MeV</Label>
              <Label x={238} y={164} size={8}>carbon’s energy levels</Label>
              {carbon && <circle cx={238} cy={dotY} r={4.5} fill={C.gold} filter="url(#xp-glow)" />}
              {u > 2.4 && <Gamma x1={240} y1={dotY} x2={290} y2={dotY - 30} k={ph(u, 2.4, 3.0)} />}
            </g>
          );
        })()}
      </g>
    );
  },
};

// --- the CNO cycle
const CNO = ['¹²C', '¹³N', '¹³C', '¹⁴N', '¹⁵O', '¹⁵N'];
const CNO_STEP: ('p' | 'b' | 'pa')[] = ['p', 'b', 'p', 'p', 'b', 'pa'];
const cnoAt = (i: number, R = 56) => {
  const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
  return [150 + R * Math.cos(a), 86 + R * Math.sin(a)];
};
const cno: Scene = {
  period: [6, 6],
  still: [2.75, 5.8],
  draw: (beat, u, t) => {
    const step = Math.floor(u) % 6;
    const f = u - Math.floor(u);
    const ty = CNO_STEP[step];
    const [ax, ay] = cnoAt(step);
    const mk = inOut(ph(f, 0.5, 1));
    const a0 = -Math.PI / 2 + (step / 6) * Math.PI * 2;
    const am = a0 + mk * (Math.PI / 3);
    const cycles = Math.floor(t / 6) + (step === 5 && f > 0.5 ? 1 : 0);
    return (
      <g>
        <circle cx={150} cy={86} r={56} fill="none" stroke={C.line} stroke-width={2} />
        {CNO.map((l, i) => {
          const [x, y] = cnoAt(i);
          const hl = beat === 1 && i === 0;
          return (
            <g key={l}>
              <circle cx={x} cy={y} r={15} fill="rgba(20,26,62,0.95)" stroke={hl ? C.gold : C.line} stroke-width={hl ? 2.5 : 1.5} />
              <Label x={x} y={y + 4} c={hl ? C.gold : C.text} size={10} w={700}>{l}</Label>
            </g>
          );
        })}
        <circle cx={150 + 56 * Math.cos(am)} cy={86 + 56 * Math.sin(am)} r={17} fill="none" stroke={C.cyan} stroke-width={2.5} filter="url(#xp-glow)" />
        {(ty === 'p' || ty === 'pa') && f < 0.55 && (() => {
          const k = ph(f, 0, 0.5);
          const px = lerp(150 + (ax - 150) * 2.0, ax, k), py = lerp(86 + (ay - 86) * 2.0, ay, k);
          return <g><circle cx={px} cy={py} r={4.5} fill="url(#xp-p)" /><Label x={px + 9} y={py + 3} anchor="start" c={C.p} size={9} w={700}>p</Label></g>;
        })()}
        {ty === 'b' && f > 0.3 && f < 0.95 && (() => {
          const k = ph(f, 0.3, 0.95);
          const px = lerp(ax, 150 + (ax - 150) * 2.0, k), py = lerp(ay, 86 + (ay - 86) * 2.0, k);
          return <g opacity={1 - k * 0.5}><circle cx={px} cy={py} r={2.5} fill={C.cyan} /><Label x={px + 6} y={py + 3} anchor="start" c={C.cyan} size={8}>e⁺ ν</Label></g>;
        })()}
        {ty === 'pa' && f > 0.55 && (() => {
          const k = out(ph(f, 0.55, 1));
          return <Nuc x={lerp(ax, 150, k)} y={lerp(ay, 86, k)} z={2} n={2} r={3.2} glow={C.gold} />;
        })()}
        <Label x={150} y={84} c={C.gold} size={10} w={700}>⁴He × {cycles}</Label>
        <Label x={150} y={96} size={8}>made</Label>
        {beat === 1 && <Label x={150} y={164} c={C.gold} size={9} w={700}>carbon used up: 0</Label>}
        {beat === 0 && <Label x={150} y={164} size={8}>4 protons in, 1 helium out</Label>}
      </g>
    );
  },
};

// --- Stellar Collapse
const SKY = [[196, 40], [232, 62], [262, 34], [252, 104], [212, 122]];
const collapseScene: Scene = {
  period: [3.8, 3.8, 3.6],
  still: [1.9, 2.8, 2.4],
  draw: (beat, u) => {
    if (beat === 0) {
      const r = u < 1 ? lerp(34, 42, out(ph(u, 0, 1))) : lerp(42, 7, inn(ph(u, 1, 1.35)));
      const bk = ph(u, 1.35, 3.4);
      return (
        <g>
          {u < 1.35 && <circle cx={150} cy={85} r={r} fill="url(#xp-star)" />}
          {u >= 1.35 && (
            <g>
              <circle cx={150} cy={85} r={10 + 130 * out(bk)} fill="none" stroke={C.amber} stroke-width={3 * (1 - bk) + 0.5} opacity={1 - bk} />
              {Array.from({ length: 22 }, (_, i) => {
                const a = (i / 22) * Math.PI * 2 + i;
                const d = 10 + (70 + (i % 4) * 16) * out(bk);
                return <circle key={i} cx={150 + Math.cos(a) * d} cy={85 + Math.sin(a) * d} r={2.2} fill={i % 3 ? C.amber : C.gold} opacity={1 - bk * 0.7} />;
              })}
              <circle cx={150} cy={85} r={5} fill="#fff" filter="url(#xp-glow)" />
            </g>
          )}
          <Label x={150} y={164} size={9}>{u < 1 ? 'the star runs out of fuel' : u < 1.4 ? 'the core falls in' : 'the outer layers blast away'}</Label>
        </g>
      );
    }
    if (beat === 1) {
      const lit = SKY.map((_, j) => u > 0.35 * j + 1.1);
      return (
        <g>
          <circle cx={64} cy={85} r={18} fill={C.gold} opacity={0.25} filter="url(#xp-blur)" />
          <circle cx={64} cy={85} r={6} fill="#fff" />
          <Label x={64} y={124} c={C.gold} size={10} w={700}>+ Stardust</Label>
          {SKY.slice(1).map(([x, y], j) => (
            <line key={j} x1={SKY[j][0]} y1={SKY[j][1]} x2={x} y2={y} stroke={lit[j] && lit[j + 1] ? C.gold : C.line} stroke-width={1.5} />
          ))}
          {SKY.map(([x, y], j) => {
            const k = ph(u, 0.35 * j + 0.1, 0.35 * j + 1.1);
            const px = lerp(64, x, inOut(k)), py = lerp(85, y, inOut(k)) - Math.sin(k * Math.PI) * 30;
            return (
              <g key={j}>
                {k > 0 && k < 1 && <circle cx={px} cy={py} r={3} fill={C.gold} filter="url(#xp-glow)" />}
                <circle cx={x} cy={y} r={lit[j] ? 5.5 : 3.5} fill={lit[j] ? C.gold : C.dim} filter={lit[j] ? 'url(#xp-glow)' : undefined} />
              </g>
            );
          })}
          <Label x={230} y={160} size={9}>permanent perks</Label>
        </g>
      );
    }
    const tiles = [['H', '#7cf2c8'], ['He', '#b28dff'], ['C', '#7cf2c8'], ['N', '#7cf2c8'], ['O', '#7cf2c8']];
    const ig = out(ph(u, 0.5, 1.5));
    const beam = ph(u, 1.5, 2.3);
    return (
      <g>
        {tiles.map(([s, c], i) => (
          <g key={s}>
            <rect x={62 + i * 36} y={18} width={30} height={30} rx={5} fill="rgba(20,26,62,0.95)" stroke={c} stroke-width={2} />
            <Label x={77 + i * 36} y={38} c={c} size={12} w={700}>{s}</Label>
            {beam > 0 && <line x1={77 + i * 36} y1={50} x2={lerp(77 + i * 36, 150, beam)} y2={lerp(50, 112, beam)} stroke={c} stroke-width={1.5} opacity={0.7} />}
          </g>
        ))}
        <Label x={150} y={64} size={8}>kept forever</Label>
        <circle cx={150} cy={116} r={30 * ig} fill="url(#xp-star)" />
        {u > 2.3 && <Label x={150} y={164} c={C.gold} size={11} w={700}>every element boosts the new star</Label>}
      </g>
    );
  },
};

// --- spallation
const spallation: Scene = {
  period: [3.8, 3.2],
  still: [2.0, 1.3],
  draw: (beat, u, t) => {
    if (beat === 0) {
      return (
        <g>
          <circle cx={150} cy={88} r={70} fill="url(#xp-star)" opacity={0.85} />
          {['Li', 'Be', 'B'].map((s, i) => {
            const show = ph(u, 0.2 + i * 0.3, 0.5 + i * 0.3);
            const burn = ph(u, 1.4 + i * 0.25, 2.2 + i * 0.25);
            const x = 110 + i * 40;
            return (
              <g key={s} opacity={show * (1 - burn * 0.75)}>
                <rect x={x - 15} y={72} width={30} height={30} rx={5} fill="rgba(20,26,62,0.95)" stroke={C.violet} stroke-width={2} />
                <Label x={x} y={92} c={C.violet} size={12} w={700}>{s}</Label>
                {burn > 0 && <path d={`M${x - 11},${76} L${x + 11},${98} M${x + 11},${76} L${x - 11},${98}`} stroke={C.red} stroke-width={2.5} opacity={burn} />}
              </g>
            );
          })}
          <Label x={150} y={166} size={9}>destroyed in the star’s core</Label>
        </g>
      );
    }
    const loop = Math.floor(t / 3.2) % 3;
    const frag = [['Li', 3, 4], ['Be', 4, 5], ['B', 5, 6]][loop] as [string, number, number];
    const k = ph(u, 0, 0.5);
    const bk = out(ph(u, 0.5, 2.2));
    return (
      <g>
        {u < 0.5 && (
          <g>
            <line x1={lerp(0, 150, k) - 60} y1={85} x2={lerp(0, 150, k)} y2={85} stroke={C.cyan} stroke-width={2} opacity={0.6} />
            <circle cx={lerp(0, 150, k)} cy={85} r={4.5} fill="url(#xp-p)" />
            <Label x={lerp(0, 150, k)} y={72} c={C.cyan} size={9} w={700}>cosmic ray</Label>
          </g>
        )}
        {u < 0.5 && <Nuc x={170} y={85} z={8} n={8} r={3.8} />}
        {u < 0.5 && <Label x={170} y={124} size={9}>¹⁶O</Label>}
        {u >= 0.5 && (
          <g>
            <circle cx={170} cy={85} r={6 + 40 * bk} fill={C.cyan} opacity={0.4 * (1 - bk)} />
            <Nuc x={170 + 70 * bk} y={85 - 40 * bk} z={frag[1]} n={frag[2]} r={3.6} glow={C.violet} />
            <Label x={170 + 70 * bk} y={85 - 40 * bk - 22} c={C.violet} size={12} w={700}>{frag[0]}</Label>
            {Array.from({ length: 6 }, (_, i) => {
              const a = 1.4 + i * 0.75;
              return <circle key={i} cx={170 + Math.cos(a) * 80 * bk} cy={85 + Math.sin(a) * 60 * bk} r={3.6} fill={i % 2 ? 'url(#xp-n)' : 'url(#xp-p)'} />;
            })}
          </g>
        )}
      </g>
    );
  },
};

// --- beam steering
const steering: Scene = {
  period: [4, 3.8, 5.2],
  still: [3.0, 2.0, 4.0],
  draw: (beat, u) => {
    if (beat === 2) {
      const X0 = 34, X1 = 284, Y0 = 92, A = 44;
      const xm = X0 + (X1 - X0) * ph(u, 0, 4);
      const path = (f: (x: number) => number) => {
        let d = '';
        for (let x = X0; x <= xm; x += 3) d += `${d ? ' L' : 'M'}${x},${(Y0 - f((x - X0) / 50) * A).toFixed(1)}`;
        return d;
      };
      const pOnly = (tau: number) => 0.32 + 0.68 * Math.cos(3.2 * tau) * Math.exp(-0.45 * tau);
      const pid = (tau: number) => Math.exp(-1.6 * tau) * (Math.cos(3 * tau) + 0.53 * Math.sin(3 * tau));
      return (
        <g>
          <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke={C.mint} stroke-dasharray="4 3" />
          <Label x={X1} y={Y0 + 12} anchor="end" c={C.mint} size={8}>centre</Label>
          <line x1={X0} x2={X0} y1={36} y2={150} stroke={C.line} />
          <Label x={X0 - 4} y={44} anchor="end" size={8}>error</Label>
          <Label x={X1} y={160} anchor="end" size={8}>time →</Label>
          {xm > X0 + 3 && <path d={path(pOnly)} fill="none" stroke={C.amber} stroke-width={2} stroke-dasharray="5 3" />}
          {xm > X0 + 3 && <path d={path(pid)} fill="none" stroke={C.cyan} stroke-width={2.5} />}
          <line x1={X0 + 40} x2={X0 + 58} y1={18} y2={18} stroke={C.amber} stroke-width={2} stroke-dasharray="5 3" />
          <Label x={X0 + 62} y={21} anchor="start" c={C.amber} size={9}>P only: settles off centre</Label>
          <line x1={X0 + 40} x2={X0 + 58} y1={32} y2={32} stroke={C.cyan} stroke-width={2.5} />
          <Label x={X0 + 62} y={35} anchor="start" c={C.cyan} size={9}>PID: back to centre</Label>
        </g>
      );
    }
    const off = beat === 0 ? 34 * inOut(ph(u, 0.2, 3.2)) : 34 * (1 - inOut(ph(u, 0.7, 1.9)));
    const a = -0.5;
    const bx = 100 + Math.cos(a) * off, by = 85 + Math.sin(a) * off;
    const lumi = 1 - (off / 34) * 0.65;
    return (
      <g>
        <circle cx={100} cy={85} r={58} fill="rgba(20,26,62,0.9)" stroke={beat === 1 && u > 1.9 ? C.mint : C.line} stroke-width={2.5} />
        <line x1={100} x2={100} y1={33} y2={137} stroke={C.line} stroke-dasharray="3 3" />
        <line x1={48} x2={152} y1={85} y2={85} stroke={C.line} stroke-dasharray="3 3" />
        <circle cx={bx} cy={by} r={12} fill={C.cyan} opacity={0.3} filter="url(#xp-blur)" />
        <circle cx={bx} cy={by} r={6} fill={C.cyan} />
        {beat === 1 && u > 0.4 && u < 2.1 && (
          <g opacity={1 - ph(u, 1.9, 2.1)}>
            <circle cx={bx} cy={by} r={13} fill="none" stroke={C.text} stroke-width={2} />
            <circle cx={bx + 9} cy={by + 12} r={6} fill={C.text} opacity={0.85} />
          </g>
        )}
        {beat === 1 && u > 1.9 && <Label x={100} y={24} c={C.gold} size={11} w={700}>+ focus bonus</Label>}
        <Label x={100} y={164} size={8}>beam pipe, seen end-on</Label>
        <rect x={214} y={34} width={22} height={110} rx={4} fill="rgba(120,150,255,0.15)" />
        <rect x={214} y={144 - 110 * lumi} width={22} height={110 * lumi} rx={4} fill={lumi > 0.8 ? C.mint : lumi > 0.55 ? C.amber : C.red} />
        <Label x={225} y={160} size={8}>luminosity</Label>
      </g>
    );
  },
};

// --- the Iron Wall
const BE: [number, number][] = [[1, 0], [2, 1.1], [3, 2.6], [4, 7.07], [6, 5.3], [7, 5.6], [9, 6.5], [12, 7.68], [16, 7.98], [20, 8.03], [24, 8.26], [28, 8.45], [32, 8.49], [40, 8.55], [48, 8.67], [56, 8.79], [62, 8.79], [80, 8.71], [100, 8.6], [130, 8.45], [160, 8.25], [208, 7.87], [238, 7.57]];
// square-root scale, so the light elements where all the action is get room
const bx_ = (A: number) => 30 + 240 * Math.sqrt(A / 240);
const by_ = (b: number) => 152 - b * 12.5;
const BE_PATH = BE.map(([A, b], i) => `${i ? 'L' : 'M'}${bx_(A).toFixed(1)},${by_(b).toFixed(1)}`).join(' ');
function beAt(A: number): number {
  for (let i = 1; i < BE.length; i++) if (A <= BE[i][0]) return lerp(BE[i - 1][1], BE[i][1], (A - BE[i - 1][0]) / (BE[i][0] - BE[i - 1][0]));
  return BE[BE.length - 1][1];
}
const STOPS: [number, string][] = [[1, 'H'], [4, 'He'], [12, 'C'], [16, 'O'], [28, 'Si'], [56, 'Fe']];
const ironwall: Scene = {
  period: [4.6, 4.2, 4.2],
  still: [4.0, 2.6, 2.6],
  draw: (beat, u) => {
    if (beat === 0) {
      const seg = Math.min(STOPS.length - 1, Math.floor(u / 0.6));
      const k = inOut(ph(u - seg * 0.6, 0, 0.45));
      const A = seg >= STOPS.length - 1 ? 56 : lerp(STOPS[seg][0], STOPS[seg + 1][0], k);
      return (
        <g>
          <rect x={bx_(56)} y={30} width={240 - 56} height={124} fill={C.red} opacity={0.06} />
          <path d={BE_PATH} fill="none" stroke={C.violet} stroke-width={2.5} />
          {STOPS.map(([a, s], i) => <Label key={s} x={bx_(a)} y={s === 'H' ? by_(0) - 8 : by_(beAt(a)) + (i % 2 ? -9 : 16)} c={s === 'Fe' ? C.gold : C.muted} size={s === 'Fe' ? 11 : 9} w={700}>{s}</Label>)}
          {STOPS.slice(1).map(([a], i) => {
            const pk = ph(u, (i + 1) * 0.6 - 0.15, (i + 1) * 0.6 + 0.5);
            return pk > 0 && pk < 1 ? <Label key={a} x={bx_(a) + 4} y={by_(beAt(a)) - 20 - pk * 14} c={C.gold} size={9} w={700} o={1 - pk}>+E</Label> : null;
          })}
          <circle cx={bx_(A)} cy={by_(beAt(A)) - 1} r={5} fill={C.cyan} filter="url(#xp-glow)" />
          <Label x={150} y={24} c={C.muted} size={8}>how tightly each nucleus is bound</Label>
          <Label x={226} y={118} c={C.red} size={9} w={700} o={ph(u, 3.4, 3.8)}>past iron: fusing costs energy</Label>
          <Label x={150} y={166} size={8}>mass number →</Label>
        </g>
      );
    }
    if (beat === 1) {
      const R = lerp(16, 32, ph(u, 0, 3.2));
      const income = 1 - 0.6 * ph(u, 0.4, 3.6);
      return (
        <g>
          <circle cx={90} cy={88} r={R + 10} fill={C.amber} opacity={0.15} filter="url(#xp-blur)" />
          <circle cx={90} cy={88} r={R} fill="#7a3b1a" stroke="#e8590c" stroke-width={2} />
          <Label x={90} y={92} c="#ffd6b8" size={10} w={700}>Fe</Label>
          {[0, 1, 2, 3].map((j) => {
            const k = ((u * 0.9 + j / 4) % 1);
            const a = j * 1.7 + 0.4;
            const x1 = 90 + Math.cos(a) * 80, y1 = 88 + Math.sin(a) * 70;
            const x2 = 90 + Math.cos(a) * R, y2 = 88 + Math.sin(a) * R;
            return <g key={j}>
              <Gamma x1={x1} y1={y1} x2={x2} y2={y2} k={cl(k * 2)} />
              {k > 0.5 && <circle cx={lerp(x2, x2 + Math.cos(a + 0.6) * 40, (k - 0.5) * 2)} cy={lerp(y2, y2 + Math.sin(a + 0.6) * 40, (k - 0.5) * 2)} r={3} fill={C.violet} opacity={1 - (k - 0.5) * 2} />}
            </g>;
          })}
          <Label x={90} y={160} size={8}>γ rays split iron back into helium</Label>
          <Meter x={180} y={80} w={100} v={income} label="your income" c={income > 0.6 ? C.cyan : C.red} />
          <Label x={230} y={112} c={C.red} size={11} w={700}>−{Math.round((1 - income) * 100)}%</Label>
        </g>
      );
    }
    const fill = ph(u, 0, 2);
    const boom = ph(u, 2, 3);
    const M = fill * 1.44;
    return (
      <g>
        {u < 2 ? <circle cx={150} cy={70} r={lerp(14, 34, fill)} fill="#7a3b1a" stroke="#e8590c" stroke-width={2} />
          : <g>
            <circle cx={150} cy={70} r={34 * (1 - boom) + 5} fill="#fff" opacity={0.9} filter="url(#xp-glow)" />
            <circle cx={150} cy={70} r={34 + 90 * out(boom)} fill="none" stroke={C.gold} stroke-width={3} opacity={1 - boom} />
          </g>}
        <rect x={40} y={130} width={220} height={8} rx={4} fill="rgba(120,150,255,0.15)" />
        <rect x={40} y={130} width={200 * fill} height={8} rx={4} fill={fill >= 1 ? C.red : '#e8590c'} />
        <line x1={240} x2={240} y1={124} y2={144} stroke={C.red} stroke-width={2} />
        <Label x={240} y={156} c={C.red} size={9} w={700}>1.44 M☉</Label>
        <Label x={40} y={124} anchor="start" size={9}>core mass {M.toFixed(2)} M☉</Label>
        {u > 2.2 && <Label x={150} y={20} c={C.gold} size={12} w={700}>bonus Stardust</Label>}
      </g>
    );
  },
};

// --- neutron capture on the Chart of Nuclides
const N0 = 30, Z0 = 26, CELL = 26, GX = 62, GY = 128;
const STABLE: Record<number, number[]> = { 26: [30, 31, 32], 27: [32], 28: [30, 32, 33, 34, 36], 29: [34, 36] };
const ELS = ['Fe', 'Co', 'Ni', 'Cu'];
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n: number) => String(n).split('').map((d) => SUP[+d]).join('');
const cellX = (n: number) => GX + (n - N0) * CELL;
const cellY = (z: number) => GY - (z - Z0) * CELL;
function Grid({ glow }: { glow: number }) {
  const cells: JSX.Element[] = [];
  for (let z = Z0; z <= Z0 + 3; z++) for (let n = N0; n <= N0 + 7; n++) {
    const st = STABLE[z].includes(n);
    const order = (z - Z0) * 2 + (n - N0);
    const on = st && glow > order / 14;
    cells.push(<rect key={`${z}-${n}`} x={cellX(n) - 12} y={cellY(z) - 12} width={24} height={24} rx={3}
      fill={on ? 'rgba(124,242,200,0.2)' : 'rgba(120,150,255,0.06)'} stroke={on ? C.mint : C.line} stroke-width={on ? 1.5 : 1} />);
  }
  return (
    <g>
      {cells}
      {ELS.map((e, i) => <Label key={e} x={GX - 22} y={cellY(Z0 + i) + 4} anchor="end" c={C.text} size={9} w={700}>{e}</Label>)}
      <Label x={14} y={60} anchor="middle" size={8}>protons</Label>
      <Label x={14} y={70} anchor="middle" size={10}>↑</Label>
      <Label x={GX + 7 * CELL / 2} y={164} size={8}>neutrons →</Label>
    </g>
  );
}
const sprocess: Scene = {
  period: [3.6, 3.4, 5.0],
  still: [3.0, 2.4, 4.0],
  draw: (beat, u) => {
    if (beat === 0) {
      return (
        <g>
          <Grid glow={ph(u, 0.2, 2.2)} />
          {u > 2.3 && <Label x={GX + 7 * CELL / 2 + 10} y={22} c={C.mint} size={9} w={700}>stable nuclei: the valley</Label>}
        </g>
      );
    }
    // a scripted walk: [z, n] positions and how each step happens
    const walk: { z: number; n: number; how: 'n' | 'b' }[] = beat === 1
      ? [{ z: 26, n: 30, how: 'n' }, { z: 26, n: 31, how: 'n' }, { z: 26, n: 32, how: 'n' }]
      : [{ z: 26, n: 32, how: 'n' }, { z: 26, n: 33, how: 'b' }, { z: 27, n: 32, how: 'n' }, { z: 27, n: 33, how: 'b' }, { z: 28, n: 32, how: 'n' }];
    const dur = beat === 1 ? 1.1 : 0.95;
    const i = Math.min(walk.length - 1, Math.floor(u / dur));
    const f = u - i * dur;
    const cur = walk[i], nxt = walk[i + 1];
    const mk = nxt ? inOut(ph(f, 0.45, 0.75)) : 0;
    const mz = nxt ? lerp(cur.z, nxt.z, mk) : cur.z;
    const mn = nxt ? lerp(cur.n, nxt.n, mk) : cur.n;
    const atZ = mk > 0.5 && nxt ? nxt.z : cur.z, atN = mk > 0.5 && nxt ? nxt.n : cur.n;
    const unstable = !STABLE[atZ].includes(atN);
    const trail = walk.slice(0, i + 1);
    return (
      <g>
        <Grid glow={1} />
        <polyline points={[...trail.map((w) => `${cellX(w.n)},${cellY(w.z)}`), `${cellX(mn)},${cellY(mz)}`].join(' ')} fill="none" stroke={C.gold} stroke-width={2} opacity={0.6} />
        {nxt && cur.how === 'n' && f < 0.5 && (() => {
          const k = ph(f, 0, 0.45);
          return <circle cx={lerp(cellX(cur.n) - 44, cellX(cur.n), k)} cy={cellY(cur.z) - 14 + 14 * k} r={4} fill="url(#xp-n)" />;
        })()}
        {nxt && cur.how === 'b' && f > 0.4 && (() => {
          const k = ph(f, 0.4, 0.95);
          return <g opacity={1 - k}><circle cx={cellX(cur.n) + 30 * k} cy={cellY(cur.z) + 26 * k} r={2.5} fill={C.cyan} /><Label x={cellX(cur.n) + 30 * k + 8} y={cellY(cur.z) + 26 * k + 3} anchor="start" c={C.cyan} size={9} w={700}>e⁻</Label></g>;
        })()}
        <circle cx={cellX(mn)} cy={cellY(mz)} r={9} fill={unstable ? C.red : C.gold} opacity={0.9} filter="url(#xp-glow)" />
        <rect x={cellX(atN) - 17} y={cellY(atZ) - 29} width={34} height={15} rx={4} fill="rgba(5,6,15,0.85)" />
        <Label x={cellX(atN)} y={cellY(atZ) - 18} c={unstable ? C.red : C.gold} size={11} w={700}>{`${sup(atZ + atN)}${ELS[atZ - Z0]}`}</Label>
        <Label x={286} y={22} anchor="end" c={nxt?.how === 'b' ? C.cyan : C.muted} size={9} w={700}>
          {nxt ? (cur.how === 'n' ? 'neutron captured: one step right' : 'β decay: up and left') : unstable ? '' : 'stable'}
        </Label>
      </g>
    );
  },
};

// --- branch points and the Hot Cell
const hotcell: Scene = {
  period: [4.8, 3.8, 5.0],
  still: [4.0, 2.8, 3.0],
  draw: (beat, u) => {
    if (beat === 0) {
      const BX = 140, BY = 100;
      const dots: JSX.Element[] = [];
      let waiting = 0;
      for (let j = 0; j * 0.4 < u; j++) {
        const t0 = j * 0.4, k = ph(u, t0, t0 + 0.4);
        const fate = j % 3;
        if (k < 1) { dots.push(<circle key={j} cx={lerp(20, BX, k)} cy={BY} r={3.5} fill={C.gold} />); continue; }
        const k2 = ph(u, t0 + 0.4, t0 + 1.0);
        if (fate === 1) { waiting++; continue; }
        if (k2 >= 1) continue;
        const tx = fate === 0 ? BX + 70 : BX - 46, ty = fate === 0 ? BY : BY - 52;
        dots.push(<circle key={j} cx={lerp(BX, tx, k2)} cy={lerp(BY, ty, k2)} r={3.5} fill={fate === 0 ? C.cyan : C.violet} opacity={1 - k2 * 0.5} />);
      }
      return (
        <g>
          <rect x={BX - 22} y={BY - 16} width={44} height={32} rx={5} fill="rgba(255,90,90,0.12)" stroke={C.red} stroke-width={2} />
          <Label x={BX} y={BY + 4} c={C.red} size={11} w={700}>⁸⁵Kr</Label>
          <rect x={BX + 70 - 22} y={BY - 16} width={44} height={32} rx={5} fill="rgba(20,26,62,0.95)" stroke={C.cyan} stroke-width={1.5} />
          <Label x={BX + 70} y={BY + 4} c={C.cyan} size={10} w={700}>⁸⁶Kr</Label>
          <Label x={BX + 70} y={BY + 30} c={C.cyan} size={8}>catch a neutron</Label>
          <rect x={BX - 46 - 22} y={BY - 52 - 16} width={44} height={32} rx={5} fill="rgba(20,26,62,0.95)" stroke={C.violet} stroke-width={1.5} />
          <Label x={BX - 46} y={BY - 52 + 4} c={C.violet} size={10} w={700}>⁸⁵Rb</Label>
          <Label x={BX - 46} y={BY - 52 - 22} c={C.violet} size={8}>decay first</Label>
          {dots}
          {Array.from({ length: Math.min(waiting, 8) }, (_, j) => <circle key={j} cx={BX - 21 + (j % 4) * 14} cy={BY + 26 + Math.floor(j / 4) * 9} r={3.5} fill={C.amber} />)}
          {waiting > 0 && <Label x={BX} y={BY + 54} c={C.amber} size={9} w={700}>waiting: {waiting}</Label>}
        </g>
      );
    }
    if (beat === 1) {
      const glow = ph(u, 1.4, 2.0);
      return (
        <g>
          {Array.from({ length: 8 }, (_, j) => {
            const k = inOut(ph(u, 0.15 * j, 0.15 * j + 0.8));
            if (k >= 1) return null;
            return <circle key={j} cx={lerp(40 + (j % 4) * 14, 196, k)} cy={lerp(80 + Math.floor(j / 4) * 12, 92, k) - Math.sin(k * Math.PI) * 30} r={4} fill={C.amber} />;
          })}
          <circle cx={196} cy={92} r={46} fill={C.amber} opacity={0.25 * glow} filter="url(#xp-blur)" />
          <rect x={168} y={58} width={56} height={72} rx={10} fill="#2a2f4a" stroke={glow > 0 ? C.amber : C.line} stroke-width={2.5} />
          <Label x={196} y={98} c={glow > 0 ? C.amber : C.dim} size={20}>☢</Label>
          <Label x={196} y={146} size={8}>Hot Cell</Label>
          {u > 2 && [0, 1, 2].map((j) => {
            const k = ((u - 2) * 0.7 + j / 3) % 1;
            let d = '';
            for (let y = 0; y <= 24; y += 2) d += `${d ? ' L' : 'M'}${(186 + j * 10 + Math.sin(y / 3 + u * 4) * 3).toFixed(1)},${(52 - y - k * 20).toFixed(1)}`;
            return <path key={j} d={d} fill="none" stroke={C.amber} stroke-width={1.5} opacity={1 - k} />;
          })}
          {u > 2.2 && <Label x={84} y={140} c={C.gold} size={11} w={700}>heat → every run</Label>}
        </g>
      );
    }
    const X0 = 40, X1 = 250, Y0 = 140, H = 100, T = 52;
    const xm = X0 + (X1 - X0) * ph(u, 0, 4.2);
    let d = '';
    for (let x = X0; x <= xm; x += 3) d += `${d ? ' L' : 'M'}${x},${(Y0 - H * 2 ** (-(x - X0) / T)).toFixed(1)}`;
    const left = 2 ** (-(xm - X0) / T);
    return (
      <g>
        <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke={C.line} />
        <line x1={X0} x2={X0} y1={Y0} y2={Y0 - H - 6} stroke={C.line} />
        {[1, 2, 3].map((h) => (
          <g key={h} opacity={xm >= X0 + h * T ? 1 : 0.25}>
            <line x1={X0 + h * T} x2={X0 + h * T} y1={Y0} y2={Y0 - H * 2 ** -h} stroke={C.muted} stroke-dasharray="2 2" />
            <Label x={X0 + h * T} y={Y0 - H * 2 ** -h - 6} c={C.text} size={9} w={700}>{['½', '¼', '⅛'][h - 1]}</Label>
            <Label x={X0 + h * T} y={Y0 + 12} size={8}>{h} half-li{h > 1 ? 'ves' : 'fe'}</Label>
          </g>
        ))}
        {xm > X0 + 3 && <path d={d} fill="none" stroke={C.amber} stroke-width={2.5} />}
        <Label x={X0 + 4} y={Y0 - H - 10} anchor="start" size={8}>nuclei left</Label>
        <circle cx={270} cy={40} r={22} fill={C.amber} opacity={0.35 * left} filter="url(#xp-blur)" />
        <rect x={258} y={24} width={24} height={32} rx={5} fill="#2a2f4a" stroke={C.amber} stroke-width={2} opacity={0.3 + 0.7 * left} />
        <Label x={270} y={68} c={C.amber} size={8}>{Math.round(left * 100)}% heat</Label>
      </g>
    );
  },
};

// --- Phase 4: supernova and remnants
const supernovaScene: Scene = {
  period: [4.6, 4.2, 5.0],
  still: [3.0, 2.4, 3.0],
  draw: (beat, u, t) => {
    const CX = 150, CY = 88;
    if (beat === 0) {
      const fall = inOut(ph(u, 0.3, 1.6));
      const core = lerp(34, 7, fall);
      const shock = ph(u, 1.7, 3.6);
      return (
        <g>
          <circle cx={CX} cy={CY} r={78} fill="url(#xp-star)" opacity={0.35 * (1 - shock * 0.6)} />
          {Array.from({ length: 12 }, (_, j) => {
            const a = (j / 12) * Math.PI * 2;
            const r0 = lerp(70, core + 6, fall) + (shock > 0 ? shock * 60 : 0);
            return <line key={j} x1={CX + Math.cos(a) * r0} y1={CY + Math.sin(a) * r0} x2={CX + Math.cos(a) * (r0 + 8)} y2={CY + Math.sin(a) * (r0 + 8)} stroke={shock > 0 ? C.gold : C.cyan} stroke-width={2} opacity={0.8} />;
          })}
          <circle cx={CX} cy={CY} r={core} fill="#c9cdd8" stroke="#fff" stroke-width={1} />
          {shock > 0 && <circle cx={CX} cy={CY} r={core + shock * 90} fill="none" stroke={C.gold} stroke-width={3 * (1 - shock) + 0.5} opacity={1 - shock} />}
          <Label x={CX} y={CY + 3} c="#1a1d2e" size={8} w={700}>{fall < 1 ? 'Fe' : 'n'}</Label>
          <Label x={CX} y={160} c={shock > 0 ? C.gold : C.cyan} size={10} w={700}>{shock > 0 ? 'bounce: the shock goes out' : fall > 0 ? 'collapse: Earth-size → 20 km' : 'iron core at 1.44 M☉'}</Label>
        </g>
      );
    }
    if (beat === 1) {
      const k = ph(u, 0.2, 2.2);
      const blast = ph(u, 1.2, 4.0);
      return (
        <g>
          {Array.from({ length: 26 }, (_, j) => {
            const a = j * 2.399;
            const d = 10 + k * 150 * (0.6 + 0.4 * ((j * 37) % 10) / 10);
            return <line key={j} x1={CX + Math.cos(a) * (d - 8)} y1={CY + Math.sin(a) * (d - 8)} x2={CX + Math.cos(a) * d} y2={CY + Math.sin(a) * d} stroke={C.mint} stroke-width={1.2} opacity={k < 1 ? 0.9 : 0} />;
          })}
          {Array.from({ length: 18 }, (_, j) => {
            const a = (j / 18) * Math.PI * 2 + 0.2;
            const d = 12 + blast * 70;
            return <circle key={j} cx={CX + Math.cos(a) * d} cy={CY + Math.sin(a) * d * 0.85} r={3} fill={j % 3 ? C.n : C.amber} opacity={blast > 0 ? 1 - blast * 0.5 : 0} />;
          })}
          <circle cx={CX} cy={CY} r={6} fill="#fff" filter="url(#xp-glow)" />
          <Label x={CX} y={22} c={C.mint} size={10} w={700}>ν  99% of the energy</Label>
          {blast > 0.2 && <Label x={CX} y={162} c={C.amber} size={10} w={700}>ejecta + a flood of neutrons</Label>}
        </g>
      );
    }
    const ang = (t * 140) % 360;
    const grow = ph(u, 0.2, 1.4);
    return (
      <g>
        <g transform={`translate(78 84)`} opacity={grow}>
          <g transform={`rotate(${ang})`}><path d="M0,0 L-5,-52 L5,-52 Z M0,0 L-5,52 L5,52 Z" fill={C.cyan} opacity={0.35} /></g>
          <circle r={7} fill="#e7f5ff" filter="url(#xp-glow)" />
          <Label x={0} y={70} c={C.cyan} size={11} w={700}>Neutron star</Label>
          <Label x={0} y={82} size={8}>from M and B supergiants · 1.3–2.1 M☉</Label>
        </g>
        <g transform={`translate(222 84)`} opacity={ph(u, 1.4, 2.6)}>
          <ellipse rx={40} ry={10} fill="none" stroke={C.amber} stroke-width={3} transform="rotate(-15)" opacity={0.8 + 0.2 * Math.sin(t * 4)} />
          <circle r={14} fill="#05030c" stroke={C.violet} stroke-width={1.5} />
          <Label x={0} y={70} c={C.violet} size={11} w={700}>Black hole</Label>
          <Label x={0} y={82} size={8}>from O, Wolf–Rayet, LBV · 5–20 M☉</Label>
        </g>
      </g>
    );
  },
};

// --- Phase 4: the r-process on a sketch of the Chart
const RX = (n: number) => 22 + ((n - 26) / (170 - 26)) * 256;
const RY = (z: number) => 152 - ((z - 24) / (100 - 24)) * 136;
const RPATH: [number, number][] = [[30, 26], [50, 30], [50, 38], [82, 46], [82, 52], [126, 66], [126, 74], [150, 88], [162, 96]];
const RVAL = (z: number) => z + 0.0064 * z * z;
function rpathTo(k: number): string {
  const segs = RPATH.length - 1;
  const upto = k * segs;
  const pts: string[] = [];
  for (let i = 0; i <= segs; i++) {
    if (i <= upto) pts.push(`${RX(RPATH[i][0])},${RY(RPATH[i][1])}`);
    else {
      const f = upto - (i - 1);
      if (f > 0) pts.push(`${RX(lerp(RPATH[i - 1][0], RPATH[i][0], f))},${RY(lerp(RPATH[i - 1][1], RPATH[i][1], f))}`);
      break;
    }
  }
  return pts.join(' ');
}
function RChart({ k, waits }: { k: number; waits?: number[] }) {
  const valley = Array.from({ length: 16 }, (_, i) => 26 + i * 4.6).map((z) => `${RX(RVAL(z))},${RY(z)}`).join(' ');
  return (
    <g>
      {[50, 82, 126].map((m) => <line key={m} x1={RX(m)} x2={RX(m)} y1={14} y2={156} stroke={C.line} stroke-dasharray="2 3" />)}
      {[50, 82, 126].map((m) => <Label key={m} x={RX(m)} y={166} size={8}>N {m}</Label>)}
      <polyline points={valley} fill="none" stroke={C.gold} stroke-width={6} opacity={0.25} stroke-linecap="round" />
      <Label x={RX(RVAL(70)) - 8} y={RY(70)} anchor="end" c={C.gold} size={8}>valley (s-process)</Label>
      <polyline points={rpathTo(k)} fill="none" stroke={C.mint} stroke-width={2.5} stroke-linejoin="round" />
      {waits?.map((v, i) => { const [n, z] = [[50, 34], [82, 49], [126, 70]][i]; return <circle key={i} cx={RX(n)} cy={RY(z)} r={3 + v * 7} fill={C.mint} opacity={0.2 + 0.5 * v} />; })}
    </g>
  );
}
const rprocessScene: Scene = {
  period: [4.0, 5.0, 5.4],
  still: [3.6, 4.0, 4.4],
  draw: (beat, u) => {
    if (beat === 0) {
      const k = inOut(ph(u, 0.2, 3.4));
      const last = RPATH[Math.min(RPATH.length - 1, Math.round(k * (RPATH.length - 1)))];
      return (
        <g>
          <RChart k={k} />
          <circle cx={RX(last[0])} cy={RY(last[1])} r={7} fill={C.mint} opacity={0.4} filter="url(#xp-blur)" />
          <Label x={70} y={30} c={C.mint} size={10} w={700}>n n n n →</Label>
          <Label x={70} y={42} size={8}>captures outrun β decay</Label>
        </g>
      );
    }
    if (beat === 1) {
      const k = ph(u, 0.2, 4.4);
      const w = [ph(u, 0.6, 1.6) * (1 - ph(u, 2.0, 2.6) * 0.5), ph(u, 1.8, 3.0) * (1 - ph(u, 3.4, 4.0) * 0.5), ph(u, 3.2, 4.4)];
      return (
        <g>
          <RChart k={k} waits={w} />
          <Label x={70} y={30} c={C.mint} size={10} w={700}>waiting points</Label>
          <Label x={70} y={42} size={8}>closed shells stall the climb</Label>
        </g>
      );
    }
    // freeze-out: β-decay back down the diagonals, then the r and s peaks side by side
    const back = inOut(ph(u, 0.3, 2.2));
    const bars = ph(u, 2.4, 3.4);
    const peaks = [{ r: 80, s: 88 }, { r: 130, s: 138 }, { r: 195, s: 208 }];
    return (
      <g>
        <g opacity={1 - bars * 0.85}>
          <RChart k={1} />
          {[[50, 30], [82, 46], [126, 66], [150, 88]].map(([n, z], i) => (
            <line key={i} x1={RX(n)} y1={RY(z)} x2={RX(lerp(n, RVAL(z + 8), back) - 8 * back)} y2={RY(z + 10 * back)} stroke={C.amber} stroke-width={1.8} stroke-dasharray="3 2" />
          ))}
          <Label x={200} y={150} c={C.amber} size={9} w={700}>β⁻ ↖ back to stability</Label>
        </g>
        {bars > 0 && (
          <g opacity={bars}>
            {peaks.map((p, i) => {
              const x = 40 + ((p.r - 60) / 170) * 230, xs = 40 + ((p.s - 60) / 170) * 230;
              return (
                <g key={i}>
                  <rect x={x - 5} y={140 - 70 * bars} width={10} height={70 * bars} fill={C.mint} rx={2} />
                  <rect x={xs - 5} y={140 - 52 * bars} width={10} height={52 * bars} fill={C.gold} rx={2} opacity={0.8} />
                  <Label x={x} y={154} size={8} c={C.mint}>{p.r}</Label>
                  <Label x={xs + 2} y={164} size={8} c={C.gold}>{p.s}</Label>
                </g>
              );
            })}
            <Label x={40} y={34} anchor="start" c={C.mint} size={9} w={700}>r peaks</Label>
            <Label x={40} y={46} anchor="start" c={C.gold} size={9} w={700}>s peaks</Label>
          </g>
        )}
      </g>
    );
  },
};

// --- Phase 4: decay chains
const chainsScene: Scene = {
  period: [5.2, 4.6, 5.2],
  still: [4.4, 3.4, 4.2],
  draw: (beat, u) => {
    if (beat === 0) {
      const X = (n: number) => 40 + (n - 140) * 30, Y = (z: number) => 120 - (z - 89) * 28;
      const steps: [string, number, number, string][] = [['²³⁸U', 92, 146, ''], ['²³⁴Th', 90, 144, 'α'], ['²³⁴Pa', 91, 143, 'β⁻'], ['²³⁴U', 92, 142, 'β⁻'], ['²³⁰Th', 90, 140, 'α']];
      const k = ph(u, 0.2, 4.4) * (steps.length - 1);
      const i = Math.min(steps.length - 2, Math.floor(k)), f = inOut(k - i);
      const a = steps[i], b = steps[i + 1];
      return (
        <g>
          {steps.map(([l, z, n], j) => (
            <g key={j}>
              <rect x={X(n) - 22} y={Y(z) - 12} width={44} height={24} rx={4} fill="rgba(20,26,62,0.95)" stroke={j <= k + 0.5 ? C.gold : C.line} stroke-width={1.5} />
              <Label x={X(n)} y={Y(z) + 4} c={j <= k + 0.5 ? C.text : C.dim} size={9} w={700}>{l}</Label>
            </g>
          )).reverse()}
          <circle cx={lerp(X(a[2]), X(b[2]), f)} cy={lerp(Y(a[1]), Y(b[1]), f)} r={6} fill={C.gold} opacity={0.6} filter="url(#xp-glow)" />
          <Label x={lerp(X(a[2]), X(b[2]), 0.5) + 14} y={lerp(Y(a[1]), Y(b[1]), 0.5) - 4} c={b[3] === 'α' ? C.red : C.cyan} size={11} w={700}>{b[3]}</Label>
          <Label x={276} y={30} anchor="end" c={C.red} size={9} w={700}>α: 2 down, 2 left</Label>
          <Label x={276} y={42} anchor="end" c={C.cyan} size={9} w={700}>β⁻: 1 up, 1 left</Label>
          <Label x={20} y={162} anchor="start" size={8}>N →</Label>
        </g>
      );
    }
    if (beat === 1) {
      const fill = 1 - Math.exp(-ph(u, 0.3, 4.0) * 3.2);
      const lvl = 70 * fill;
      return (
        <g>
          <rect x={40} y={40} width={70} height={100} rx={6} fill="rgba(255,212,59,0.18)" stroke={C.gold} stroke-width={1.5} />
          <Label x={75} y={96} c={C.gold} size={11} w={700}>²³⁸U</Label>
          <Label x={75} y={154} size={8}>parent: 4.5 Gy</Label>
          <path d="M112,120 L168,120" stroke={C.gold} stroke-width={2} />
          <Label x={140} y={114} size={8}>in</Label>
          <rect x={170} y={140 - 80} width={50} height={80} rx={6} fill="none" stroke={C.mint} stroke-width={1.5} />
          <rect x={170} y={140 - lvl} width={50} height={lvl} rx={6} fill="rgba(124,242,200,0.3)" />
          <Label x={195} y={154} size={8}>²²⁶Ra: 1600 y</Label>
          <path d="M222,130 L262,130" stroke={C.mint} stroke-width={2 * fill + 0.2} />
          <Label x={242} y={124} size={8}>out</Label>
          <Label x={195} y={140 - lvl - 6} c={C.mint} size={9} w={700}>{fill > 0.97 ? 'in = out' : 'growing in'}</Label>
        </g>
      );
    }
    const X0 = 36, X1 = 270, Y0 = 140;
    const xm = X0 + (X1 - X0) * ph(u, 0, 4.0);
    let up = '', np = '';
    for (let x = X0; x <= xm; x += 3) {
      const s = (x - X0) / (X1 - X0);
      up += `${up ? ' L' : 'M'}${x},${(Y0 - 34 * (1 - Math.exp(-s * 5))).toFixed(1)}`;
      np += `${np ? ' L' : 'M'}${x},${(Y0 - 100 * (1 - Math.exp(-s * 12)) * Math.exp(-s * 3)).toFixed(1)}`;
    }
    return (
      <g>
        <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke={C.line} />
        <path d={np} fill="none" stroke={C.cyan} stroke-width={2.5} />
        <path d={up} fill="none" stroke={C.gold} stroke-width={2.5} />
        <Label x={X0 + 50} y={30} anchor="start" c={C.cyan} size={9} w={700}>Fr from fresh ²³⁷Np</Label>
        <Label x={X1} y={Y0 - 42} anchor="end" c={C.gold} size={9} w={700}>Fr from ²³⁵U</Label>
        <Label x={X0} y={Y0 + 14} anchor="start" size={8}>supernova</Label>
        <Label x={X1} y={Y0 + 14} anchor="end" size={8}>hours later →</Label>
      </g>
    );
  },
};

// --- Phase 4: fission and the Oklo Pile
const fissionScene: Scene = {
  period: [3.6, 4.4, 5.0],
  still: [2.6, 3.4, 3.6],
  draw: (beat, u, t) => {
    if (beat === 0) {
      const inK = ph(u, 0.1, 1.0);
      const split = ph(u, 1.0, 2.6);
      return (
        <g>
          {split <= 0 ? (
            <g>
              <Nuc x={160} y={88} z={9} n={13} r={4} />
              <Label x={160} y={140} c={C.gold} size={10} w={700}>²³⁵U</Label>
              <circle cx={lerp(20, 140, inK)} cy={88} r={4.2} fill="url(#xp-n)" />
            </g>
          ) : (
            <g>
              <Nuc x={160 - split * 70} y={88 - split * 34} z={4} n={6} r={4} />
              <Nuc x={160 + split * 70} y={88 + split * 30} z={5} n={7} r={4} />
              {[0, 1, 2].map((j) => { const a = -0.6 + j * 1.3; return <circle key={j} cx={160 + Math.cos(a) * split * 120} cy={88 + Math.sin(a) * split * 60} r={4.2} fill="url(#xp-n)" />; })}
              <circle cx={160} cy={88} r={20 + split * 50} fill={C.gold} opacity={0.4 * (1 - split)} filter="url(#xp-blur)" />
              <Label x={160} y={162} c={C.gold} size={11} w={700}>≈ 200 MeV + 2–3 neutrons</Label>
            </g>
          )}
        </g>
      );
    }
    if (beat === 1) {
      const gen = Math.floor(ph(u, 0, 4.0) * 4);
      const nodes: JSX.Element[] = [];
      for (let g = 0; g <= gen; g++) {
        const x = 40 + g * 70;
        nodes.push(<g key={g}><Nuc x={x} y={84} z={4} n={5} r={3} glow={C.gold} /></g>);
        if (g < gen) {
          nodes.push(<line key={`a${g}`} x1={x + 14} y1={84} x2={x + 56} y2={84} stroke={C.n} stroke-width={2} />);
          nodes.push(<line key={`b${g}`} x1={x + 10} y1={92} x2={x + 30} y2={130} stroke={C.dim} stroke-width={1.5} stroke-dasharray="2 2" />);
          nodes.push(<line key={`c${g}`} x1={x + 10} y1={76} x2={x + 30} y2={40} stroke={C.dim} stroke-width={1.5} stroke-dasharray="2 2" />);
        }
      }
      return (
        <g>
          {nodes}
          <Label x={150} y={156} c={C.mint} size={12} w={700}>k = 1: steady</Label>
          <Label x={150} y={30} size={8}>the other neutrons escape or are absorbed</Label>
        </g>
      );
    }
    const k = cl(1 + 0.05 * Math.sin(t * 1.7));
    const rod = 0.5 + 0.18 * Math.sin(t * 1.7 + 1.2);
    return (
      <g>
        <rect x={110} y={40} width={80} height={100} rx={8} fill="rgba(178,242,92,0.12)" stroke={C.mint} stroke-width={1.5} />
        {[0, 1, 2].map((j) => <rect key={j} x={126 + j * 22} y={40} width={8} height={100 * rod} fill="#3a3f5c" stroke={C.dim} />)}
        <Label x={150} y={156} size={9}>control rods follow the slow neutrons</Label>
        <g>
          <line x1={20} x2={96} y1={70} y2={70} stroke={C.line} />
          {[0, 1, 2, 3, 4].map((j) => <circle key={j} cx={24 + j * 3} cy={70} r={2.5} fill={C.n} />)}
          <Label x={20} y={62} anchor="start" size={8}>prompt: 99.35%, at once</Label>
          <circle cx={24 + ((u * 18) % 70)} cy={100} r={3} fill={C.amber} />
          <line x1={20} x2={96} y1={100} y2={100} stroke={C.line} />
          <Label x={20} y={92} anchor="start" c={C.amber} size={8}>delayed: 0.65%, seconds</Label>
        </g>
        <Label x={250} y={90} c={k > 1.02 ? C.amber : C.mint} size={12} w={700}>k ≈ 1.00</Label>
      </g>
    );
  },
};

const SCENES: Record<string, Scene> = {
  barrier, rhythm, ring, hoyle, cno, collapse: collapseScene, spallation, steering, ironwall, sprocess, hotcell,
  supernova: supernovaScene, rprocess: rprocessScene, chains: chainsScene, fission: fissionScene,
};

function Defs() {
  return (
    <defs>
      <radialGradient id="xp-p" cx="35%" cy="35%"><stop offset="0" stop-color="#ffc2d2" /><stop offset="0.5" stop-color="#ff4d7e" /><stop offset="1" stop-color="#9b1240" /></radialGradient>
      <radialGradient id="xp-n" cx="35%" cy="35%"><stop offset="0" stop-color="#eef2ff" /><stop offset="0.5" stop-color="#93a5da" /><stop offset="1" stop-color="#39466f" /></radialGradient>
      <radialGradient id="xp-star"><stop offset="0" stop-color="#fffbe6" /><stop offset="0.35" stop-color="#ffd43b" /><stop offset="0.8" stop-color="#ff8a3d" /><stop offset="1" stop-color="#ff5c3d" stop-opacity="0.2" /></radialGradient>
      <filter id="xp-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
      <filter id="xp-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
  );
}

/** One beat of a guide, looping. */
export function ExplainScene({ id, beat }: { id: string; beat: number }) {
  const sc = SCENES[id];
  const t = useClock(`${id}:${beat}`, sc?.still[beat] ?? 0);
  if (!sc) return null;
  const u = t % sc.period[beat];
  return (
    <svg class="xp-svg" viewBox="0 0 300 170" role="img" aria-label={EXPLAINER_BY_ID[id]?.beats[beat]}>
      <Defs />
      {sc.draw(beat, u, t)}
    </svg>
  );
}

/** The guide modal body: scene, caption, step dots and Back / Next. */
export function Explain({ id, beat }: { id: string; beat: number }) {
  const e = EXPLAINER_BY_ID[id];
  if (!e) return null;
  const last = beat >= e.beats.length - 1;
  const go = (b: number) => { game.modal.value = { k: 'explain', id, beat: b }; };
  return (
    <>
      <div class="kicker">How it works</div>
      <h2>{e.title}</h2>
      <div class="xp-stage"><ExplainScene key={`${id}:${beat}`} id={id} beat={beat} /></div>
      <div class="lead xp-cap">{e.beats[beat]}</div>
      {e.beats.length > 1 && <div class="dots">{e.beats.map((_, i) => <i key={i} class={i === beat ? 'on' : ''} />)}</div>}
      <div class="row" style={{ gap: '8px' }}>
        {beat > 0 && <button class="btn grow" style={{ height: '46px' }} onClick={() => go(beat - 1)}>Back</button>}
        <button class="buy ok wide grow" style={{ width: 'auto' }} onClick={() => (last ? game.closeModal() : go(beat + 1))}>
          <span class="x">{last ? 'Got it' : 'Next'}</span>
        </button>
      </div>
    </>
  );
}

/** A small "?" that replays the guide for whatever it sits beside. */
export function Why({ id, label }: { id: string; label?: string }) {
  return (
    <button class="why" aria-label={`How it works: ${EXPLAINER_BY_ID[id]?.title ?? ''}`} title="How it works"
      onClick={(ev) => { ev.stopPropagation(); game.explain(id); }}>{label ?? '?'}</button>
  );
}

/** The library of guides (Table tab › Guides). */
export function Guides() {
  game.version.value;
  const known = new Set(knownExplainers(game.s).map((e) => e.id));
  return (
    <>
      <div class="sec-h"><div><h2>How it works</h2><div class="sub">Animated guides to the game’s physics. New ones appear as you go.</div></div></div>
      <div class="xp-list">
        {EXPLAINERS.map((e) => known.has(e.id) ? (
          <button key={e.id} class="card xp-item" onClick={() => game.explain(e.id)}>
            <span class="xp-play">▶</span>
            <span class="grow"><b>{e.title}</b><span class="sub">{e.blurb}</span></span>
          </button>
        ) : (
          <div key={e.id} class="card xp-item locked">
            <span class="xp-play">?</span>
            <span class="grow"><b>Not yet discovered</b><span class="sub">Keep playing to unlock this guide</span></span>
          </div>
        ))}
      </div>
    </>
  );
}
