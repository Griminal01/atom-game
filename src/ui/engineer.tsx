import { fmtEnergy } from '../core/format';
import { ENGINEER_MAX, partName, rebuildPlan, slotLabel } from '../core/engineer';
import { computeMods, placeCost } from '../core/rules';
import { COMP_BY_ID, COMPONENTS, ringOf } from '../data/components';
import { game } from '../game';
import { AutoChip } from './lab';

const pct = (a: number, b: number) => {
  const v = (b / Math.max(a, 1e-30) - 1) * 100;
  return `${v >= 0 ? '+' : ''}${Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v)}%`;
};

/** John Adams at work on the Collider tab: blueprint, rebuild, survey and optimise. */
export function EngineerCard() {
  game.version.value;
  const s = game.s;
  const lvl = s.scientists.adams ?? 0;
  if (lvl <= 0) return null;
  const bp = s.blueprint;
  const plan = rebuildPlan(s);
  const m = computeMods(s);
  // the part the rebuild will place next (cheapest missing), for the status line
  const next = plan.missing.filter((i) => !s.slots[i]).sort((a, b) => placeCost(s, bp![a]!.t, m, ringOf(a)) - placeCost(s, bp![b]!.t, m, ringOf(b)))[0];
  const counts = bp ? COMPONENTS.map((d) => ({ d, n: bp.filter((b, i) => b?.t === d.id && ringOf(i) < s.rings).length })).filter((x) => x.n) : [];
  const sv = game.surveyed.value;
  const fresh = sv && sv.sig === game.layoutSig();
  const g = fresh ? sv.g : null;
  return (
    <div class="eng" style={{ '--c': '#74c0fc' }}>
      <div class="row eng-h">
        <div class="face">JA</div>
        <div class="grow">
          <div class="n">John Adams <span class="lv">Lv {lvl}/{ENGINEER_MAX}</span></div>
          <div class="y">Collider engineer</div>
        </div>
        {lvl >= 2 && <AutoChip k="autoRebuild" label="Auto" />}
      </div>
      {!bp ? (
        <p>No blueprint yet. I'll draw one of this ring when the star collapses, or save it now and I'll rebuild it for you after the next one.</p>
      ) : plan.missing.length === 0 ? (
        <p>The ring matches the blueprint: {counts.map((x) => `${x.n} ${x.d.short}`).join(' · ')}.</p>
      ) : s.rebuild ? (
        <p>Rebuilding: <b class="num">{plan.total - plan.missing.length}/{plan.total}</b> parts in place.{next !== undefined && <> Next: {partName(bp[next]!.t)} in {slotLabel(s, next)}, once it costs under half your energy (<span class="num">{fmtEnergy(placeCost(s, bp[next]!.t, m, ringOf(next)))}</span>).</>}</p>
      ) : (
        <p>Blueprint: {counts.map((x) => `${x.n} ${x.d.short}`).join(' · ')}. <b class="num">{plan.missing.length}</b> to place.{lvl < 2 && ' Train me to Lv 2 and I\'ll start on my own after each collapse.'}</p>
      )}
      <div class="row eng-btns">
        {bp && plan.missing.length > 0 && (
          <button class={`btn ${s.rebuild ? 'on' : ''}`} onClick={() => game.toggleRebuild()}>{s.rebuild ? 'Pause rebuild' : 'Rebuild'}</button>
        )}
        <button class="btn" onClick={() => game.saveBlueprint()}>{bp ? 'Save this layout' : 'Save layout'}</button>
        <button class="btn" onClick={() => game.runSurvey()}>Survey</button>
        {lvl >= 3 && <button class="btn" onClick={() => game.optimise()}>Optimise</button>}
      </div>
      {fresh && (
        g ? (
          <div class="eng-tip">
            <div class="grow">
              {g.swap ? 'Swap' : 'Move'} the <b style={{ color: COMP_BY_ID[g.t].css }}>{partName(g.t)}</b> in {slotLabel(s, g.from)}
              {g.swap ? <> with the <b style={{ color: COMP_BY_ID[g.swap].css }}>{partName(g.swap)}</b> in {slotLabel(s, g.to)}</> : <> to {slotLabel(s, g.to)}</>}.
              {' '}Energy <b class="num">{pct(g.e0, g.e1)}</b>{Math.abs(g.d1 / Math.max(g.d0, 1e-30) - 1) > 0.001 && <>, Data <b class="num">{pct(g.d0, g.d1)}</b></>}. Free.
            </div>
            <button class="btn on" onClick={() => game.applySurvey()}>Apply</button>
          </div>
        ) : (
          <div class="eng-tip"><div class="grow">No single move or swap improves this ring right now.</div></div>
        )
      )}
    </div>
  );
}
