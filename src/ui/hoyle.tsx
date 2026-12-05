import { useEffect, useRef, useState } from 'preact/hooks';
import { computeMods } from '../core/rules';
import { game } from '../game';

/** Time for the approach ring to close onto the target, in ms. */
const CLOSE_MS = 1600;
/** Base half-widths of the timing windows in ms (scaled by Hoyle-window mods). */
const PERFECT_MS = 70;
const GOOD_MS = 170;

/**
 * Hoyle Window: an approach ring closes on the 7.65 MeV resonance (the target ring).
 * Tap when they overlap. Perfect / good / miss feed resolveHoyle().
 */
export function HoyleGame() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const start = game.hoyle.value?.start ?? performance.now();
  const w = computeMods(game.s).hoyleWindow;
  const perfect = PERFECT_MS * w;
  const good = GOOD_MS * w;
  const [now, setNow] = useState(performance.now());
  const done = useRef(false);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = performance.now();
      setNow(t);
      if (!done.current && t - start > CLOSE_MS + good + 250) {
        done.current = true;
        game.resolveHoyle('miss');
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const el = now - start;
  const p = Math.min(1.25, el / CLOSE_MS);
  // approach ring scale: 2.6 → 1.0 at CLOSE_MS, keeps shrinking a little after
  const scale = 2.6 - 1.6 * p;
  const zonePx = 120 + (good / CLOSE_MS) * 1.6 * 120 * 2;

  const tap = (e: Event) => {
    e.stopPropagation();
    if (done.current) return;
    done.current = true;
    const err = Math.abs(performance.now() - start - CLOSE_MS);
    game.resolveHoyle(err <= perfect ? 'perfect' : err <= good ? 'good' : 'miss');
  };

  return (
    <div class="hoyle" onPointerDown={tap}>
      <div class="stage">
        <div class="lbl t">HOYLE RESONANCE</div>
        <div class="zone" style={{ width: `${zonePx}px`, height: `${zonePx}px` }} />
        <div class="target" />
        <div class="appr" style={{ transform: `translate(-50%, -50%) scale(${scale})`, opacity: Math.min(1, el / 200) }} />
        <div class="c12" style={{ color: 'var(--mint)' }}>¹²C*</div>
        <div class="lbl b">Tap when the rings meet · 7.65 MeV</div>
      </div>
    </div>
  );
}
