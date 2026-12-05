import { useState } from 'preact/hooks';
import { fmtEnergy, fmtTime } from '../core/format';
import {
  DAILY_LIMIT, DAILY_PB_QUARKS, DAILY_QUARKS, dailyMods, dayNumber, EXPERIMENT_BY_ID, EXPERIMENTS, experimentOpen,
  labLimit, labProgress, type ExperimentDef, type LabResult,
} from '../core/experiments';
import { ELEMENT_BY_SYM } from '../data/elements';
import { game } from '../game';
import { IconQuark } from './icons';

function goalText(e: ExperimentDef): string {
  return e.goal.k === 'core' ? `Build a ${e.goal.v} M☉ iron core` : `Make ${fmtEnergy(e.goal.v)} in one run`;
}

/** Banner in place of the discovery goal while an experiment runs. */
export function LabBar() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const L = s.lab!;
  const [confirm, setConfirm] = useState(false);
  const daily = L.kind === 'daily';
  const e = daily ? null : EXPERIMENT_BY_ID[L.id];
  const lim = labLimit(s);
  const p = labProgress(s);
  return (
    <div class="goal labbar">
      <div class="tile">⚗</div>
      <div class="body" style={{ textAlign: 'left' }}>
        <div class="t">
          <span>{daily ? 'Daily Experiment' : e!.name}</span>
          {lim !== null && <span class="num" style={{ color: lim - s.time < 120 ? 'var(--red)' : 'var(--mint)' }}>{fmtTime(Math.max(0, lim - s.time))}</span>}
        </div>
        <div class="h">{daily ? `Score ${fmtEnergy(s.runEnergy)} · best ${fmtEnergy(L.main.daily.best)}` : `${goalText(e!)} · ${Math.floor(p * 100)}%`}</div>
        <div class="bar"><i style={{ width: `${p * 100}%` }} /></div>
      </div>
      <button class={`leave ${confirm ? 'sure' : ''}`} onClick={() => { if (confirm) game.leaveLab(); else { setConfirm(true); setTimeout(() => setConfirm(false), 3000); } }}>
        {confirm ? 'Leave?' : 'Leave'}
      </button>
    </div>
  );
}

export function ExperimentsView() {
  const s = game.s;
  const today = dayNumber();
  const [good, bad] = dailyMods(today);
  const played = s.daily.day === today;
  return (
    <>
      <div class="sub" style={{ margin: '4px 2px 10px', fontSize: '11px', color: 'var(--muted)' }}>
        Experiments are side runs under strange rules. Your main star keeps burning in the background while you play one.
      </div>
      <div class="exp daily">
        <div class="row">
          <div class="grow">
            <div class="n">Daily Experiment</div>
            <div class="y">{fmtTime(DAILY_LIMIT)} from a cold start · new every day (UTC)</div>
          </div>
          {played && <span class="pill">Today {fmtEnergy(s.daily.dayBest)}</span>}
        </div>
        <div class="mods">
          <span class="mod good">{good.text}</span>
          <span class="mod bad">{bad.text}</span>
        </div>
        <div class="kv">
          <span>Personal best</span><span class="num">{s.daily.best > 0 ? fmtEnergy(s.daily.best) : 'none yet'}</span>
          <span>Reward</span><span><IconQuark />{DAILY_QUARKS} first finish today, +{DAILY_PB_QUARKS} for a new best</span>
        </div>
        {s.daily.history.length > 1 && (
          <div class="hist">
            {s.daily.history.slice(0, 7).reverse().map((h) => {
              const top = Math.log10(Math.max(10, s.daily.best));
              return <i key={h.day} title={fmtEnergy(h.score)} style={{ height: `${Math.max(8, (Math.log10(Math.max(1, h.score)) / top) * 100)}%` }} class={h.day === today ? 'now' : ''} />;
            })}
          </div>
        )}
        <button class="buy wide ok" onClick={() => game.showModal({ k: 'labStart', kind: 'daily', id: String(today) })}>
          <span class="x">{played ? 'Try again' : 'Start today’s run'}</span>
        </button>
      </div>
      {EXPERIMENTS.map((e) => {
        const open = experimentOpen(s, e.id);
        const best = s.expDone[e.id];
        if (!open) {
          return (
            <div key={e.id} class="exp locked">
              <div class="n">{e.name}</div>
              <div class="y">Opens when you discover {ELEMENT_BY_SYM[e.req].name}</div>
            </div>
          );
        }
        return (
          <div key={e.id} class={`exp ${best !== undefined ? 'done' : ''}`}>
            <div class="row">
              <div class="grow">
                <div class="n">{e.name}</div>
                <div class="y">{e.rules}</div>
              </div>
              {best !== undefined && <span class="pill ok">✓ {fmtTime(best)}</span>}
            </div>
            <div class="kv">
              <span>Goal</span><span>{goalText(e)}{e.limit ? ` within ${fmtTime(e.limit)}` : ''}</span>
              <span>Reward</span><span style={{ color: 'var(--mint)' }}>{e.reward} (permanent){best !== undefined ? ' ✓' : ''}</span>
            </div>
            <button class={`buy wide ${best === undefined ? 'ok' : ''}`} onClick={() => game.showModal({ k: 'labStart', kind: 'exp', id: e.id })}>
              <span class="x">{best === undefined ? 'Begin' : 'Replay for a better time'}</span>
            </button>
          </div>
        );
      })}
    </>
  );
}

export function LabStart({ kind, id }: { kind: 'exp' | 'daily'; id: string }) {
  const e = kind === 'exp' ? EXPERIMENT_BY_ID[id] : null;
  const mods = kind === 'daily' ? dailyMods(Number(id)) : null;
  return (
    <>
      <div class="kicker" style={{ color: 'var(--mint)' }}>{kind === 'daily' ? 'Daily Experiment' : 'Experiment'}</div>
      <div class="intro-art" style={{ filter: 'drop-shadow(0 0 20px #7cf2c8)' }}>⚗</div>
      <h2>{e ? e.name : 'Today’s conditions'}</h2>
      <div class="lead">
        {e ? <>{e.rules} {goalText(e)}{e.limit ? ` within ${fmtTime(e.limit)}` : ''}.</> : <>{mods![0].text}. {mods![1].text}. Make as much energy as you can in {fmtTime(DAILY_LIMIT)}. The clock only runs while the game is open.</>}
      </div>
      <div class="lead" style={{ fontSize: '12px' }}>
        You start a fresh run with your perks and scientists. Your main star is set aside and keeps burning; you return to it when you finish or leave.
      </div>
      <div class="row" style={{ gap: '8px' }}>
        <button class="btn grow" style={{ height: '48px' }} onClick={() => game.closeModal()}>Not now</button>
        <button class="buy ok wide grow" style={{ width: 'auto' }} onClick={() => game.startLab(kind, id)}><span class="x">Begin</span></button>
      </div>
    </>
  );
}

export function LabDone({ result: r }: { result: LabResult }) {
  const e = r.kind === 'exp' ? EXPERIMENT_BY_ID[r.id] : null;
  let kicker = 'Experiment ended';
  let title = 'Back to your star';
  let lead = 'Nothing lost: your main run kept going while you were away.';
  if (e && r.status === 'won') {
    kicker = 'Experiment complete';
    title = e.name;
    lead = r.first ? `Done in ${fmtTime(r.time)}. Permanent reward: ${e.reward}.` : `Done in ${fmtTime(r.time)}. Best: ${fmtTime(game.s.expDone[e.id])}.`;
  } else if (e && r.status === 'failed') {
    kicker = 'Out of time';
    title = e.name;
    lead = 'The clock ran out before the goal. Try a different build next time.';
  } else if (r.kind === 'daily' && r.status === 'done') {
    kicker = r.pb ? 'New personal best!' : 'Daily Experiment';
    title = fmtEnergy(r.score);
    lead = `Energy made in ${fmtTime(DAILY_LIMIT)}. Personal best ${fmtEnergy(game.s.daily.best)}. Back tomorrow for new conditions.`;
  }
  return (
    <>
      <div class="kicker" style={{ color: 'var(--mint)' }}>{kicker}</div>
      <div class="intro-art" style={{ filter: 'drop-shadow(0 0 20px #7cf2c8)' }}>{r.status === 'won' || r.pb ? '✦' : '⚗'}</div>
      <h2>{title}</h2>
      <div class="lead">{lead}</div>
      {r.quarks > 0 && <div class="rewards"><span class="reward"><IconQuark />+{r.quarks} Quarks</span></div>}
      <button class="buy ok wide" onClick={() => game.closeModal()}><span class="x">Continue</span></button>
    </>
  );
}
