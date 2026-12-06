import { LADDER, nextNovaRung, nextRung, rungAt, rungsAt, type Rung } from '../data/ladder';
import { STAR_BY_ID, STARS, fmtTemp, type StarClass } from '../data/stars';
import type { GameState } from '../core/state';
import { IconLock } from './icons';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export function starColor(st: StarClass): string {
  return hex(st.look.glow);
}

/** A glowing star drawn in its class colour: white-hot core, coloured body, soft corona. */
export function StarOrb({ id, size = 72, pulse }: { id: string; size?: number; pulse?: boolean }) {
  const st = STAR_BY_ID[id] ?? STARS[0];
  const c = starColor(st);
  return (
    <span
      class={`star-orb ${pulse ? 'pulse' : ''}`}
      style={{
        width: `${size}px`, height: `${size}px`,
        background: `radial-gradient(circle at 42% 40%, #fff 0%, ${c} 38%, ${c}66 62%, transparent 72%)`,
        boxShadow: `0 0 ${size * 0.45}px ${size * 0.12}px ${c}55`,
      }}
      aria-hidden="true"
    />
  );
}

/** Class, name, temperature and a real star of the kind. */
export function StarLine({ id }: { id: string }) {
  const st = STAR_BY_ID[id] ?? STARS[0];
  return (
    <span class="star-line">
      <b style={{ color: starColor(st) }}>{st.name}</b>
      <small> · {st.cls} · {fmtTemp(st.temp)} · like {st.like}</small>
    </span>
  );
}

/** The features a collapse brings, as cards. */
export function LadderReveal({ rungs, title }: { rungs: Rung[]; title: string }) {
  if (!rungs.length) return null;
  return (
    <div class="ladder-reveal">
      <div class="lr-h">{title}</div>
      {rungs.map((r) => (
        <div key={r.feature} class="lr-item">
          <div class="row"><b class="grow">{r.name}</b><span class="pill">{r.where}</span></div>
          <p>{r.blurb}</p>
        </div>
      ))}
    </div>
  );
}

/** The Star Ladder as a compact track: one pip per rung, lit once reached. */
export function LadderTrack({ s }: { s: GameState }) {
  const nx = nextRung(s);
  const steps = [...new Set(LADDER.map((r) => rungAt(s, r)).filter(Number.isFinite))].sort((a, b) => a - b);
  return (
    <div class="ladder-track">
      <div class="lt-pips">
        {steps.map((at) => {
          const done = s.collapses >= at;
          return <span key={at} class={`pip ${done ? 'on' : ''} ${nx && rungAt(s, nx) === at ? 'next' : ''}`} title={rungsAt(s, at).map((r) => r.name).join(' + ')}>{at}</span>;
        })}
      </div>
      {nx ? (
        <div class="lt-next">Collapse {rungAt(s, nx)} brings <b>{nx.name}</b></div>
      ) : nextNovaRung(s) && s.discovered.includes('Po') ? (
        <div class="lt-next">Supernova {nextNovaRung(s)!.at} brings <b>{nextNovaRung(s)!.name}</b></div>
      ) : (
        <div class="lt-next">Every rung of the Star Ladder is open.</div>
      )}
    </div>
  );
}

/** A feature still on the Star Ladder: what it is and which collapse brings it. */
export function LockedTeaser({ rung, collapses, at = rung.at }: { rung: Rung; collapses: number; at?: number }) {
  const left = at - collapses;
  return (
    <div class="locked-teaser">
      <IconLock />
      <div>
        <b>{rung.name}</b> is on the Star Ladder: it opens on collapse {at}
        {left > 0 && <> ({left === 1 ? 'your next collapse' : `${left} collapses away`})</>}. {rung.blurb}
      </div>
    </div>
  );
}
