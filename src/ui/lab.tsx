import { useRef, useState } from 'preact/hooks';
import { fmtNum } from '../core/format';
import {
  buyAllPreview, computeMods, paperCost, refineCost, refineMaxAffordable, refineUnlocked, researchAvailable,
} from '../core/rules';
import { PAPER_ENERGY, PAPER_TITLES, REFINEMENTS, REFINE_UNLOCK } from '../data/refinements';
import { BRANCHES, BRANCH_COLOR, RESEARCH, RESEARCH_BY_ID, type Branch, type ResearchDef } from '../data/research';
import { SCIENTISTS } from '../data/scientists';
import { ELEMENT_BY_SYM } from '../data/elements';
import { scientistAvailable } from '../core/actions';
import { game } from '../game';
import { IconData, IconLock, IconQuark } from './icons';
import { RUNG, featureOpen } from '../data/ladder';
import { LockedTeaser } from './star';

type View = 'tree' | 'refine' | 'staff';

const ROW_H = 62;
const GAP = 12;

export function LabPanel() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const [view, setView] = useState<View>(() => { const v = game.labView; game.labView = null; return v ?? 'tree'; });
  const refineDot = refineUnlocked(s) && (REFINEMENTS.some((r) => refineCost(s, r.id) <= s.data) || paperCost(s.papers) <= s.data);
  const staffDot = SCIENTISTS.some((sc) => ((s.scientists[sc.id] ?? 0) === 0 ? scientistAvailable(s, sc.id) && s.quarks >= sc.recruitQuarks : (sc.max === undefined || s.scientists[sc.id] < sc.max) && s.data >= sc.levelCost(s.scientists[sc.id])));
  const treeDot = buyAllPreview(s).count > 0;
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Lab</h2>
          <div class="sub">Detectors turn collisions into Data.</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span class="data-badge num"><IconData />{fmtNum(s.data)}</span>
          <div class="sub num" style={{ color: 'var(--violet)', opacity: 0.8 }}>+{fmtNum(game.rate.data, true)}/s</div>
        </div>
      </div>
      <div class="seg lab-seg">
        {([['tree', 'Research', treeDot], ['refine', 'Refine', refineDot], ['staff', 'Scientists', staffDot]] as const).map(([v, label, dot]) => (
          <button key={v} class={view === v ? 'on' : ''} onClick={() => setView(v)}>
            {label}{dot && view !== v && <i class="sdot" />}
          </button>
        ))}
      </div>
      {s.lab && <div class="lab-note">{computeMods(s).noResearch ? 'Grant Freeze: no research can be bought in this experiment.' : 'Experiment running: papers and scientists wait for your main star.'}</div>}
      {view === 'tree' && <TreeView />}
      {view === 'refine' && <RefineView />}
      {view === 'staff' && <StaffView />}
    </>
  );
}

// ---------------------------------------------------------------- tree

function TreeView() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const m = computeMods(s);
  const [sel, setSel] = useState<string | null>(null);
  const blocks = useRef<Partial<Record<Branch, HTMLDivElement | null>>>({});
  const all = buyAllPreview(s);
  const done = s.research.length;
  const jump = (b: Branch) => blocks.current[b]?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <div class="row" style={{ gap: '8px', margin: '10px 0 8px' }}>
        <button class={`buy wide grow ${all.count ? 'ok violet' : ''}`} style={{ height: '44px' }} onClick={() => game.researchAll()}>
          <span class="x">{all.count ? `Research all affordable · ${all.count}` : 'Nothing affordable yet'}</span>
          {all.count > 0 && <span class="c num"><IconData />{fmtNum(all.cost)}</span>}
        </button>
        {m.autoResearch && <AutoChip k="autoResearch" label="Auto" />}
      </div>
      <div class="sub" style={{ margin: '0 2px 8px', fontSize: '11px', color: 'var(--muted)' }}>
        {done} / {RESEARCH.length} researched · resets on Stellar Collapse
      </div>
      <div class="chips branch-chips">
        {BRANCHES.map((b) => {
          const list = RESEARCH.filter((r) => r.branch === b.id);
          const got = list.filter((r) => s.research.includes(r.id)).length;
          const can = list.some((r) => researchAvailable(s, r.id) && r.cost <= s.data);
          return (
            <button key={b.id} class="chip bchip" style={{ '--bc': BRANCH_COLOR[b.id] }} onClick={() => jump(b.id)}>
              <i class="sw" />{b.name}<span class="l num">{got}/{list.length}</span>{can && <i class="sdot" />}
            </button>
          );
        })}
      </div>
      {BRANCHES.map((b) => (
        <div key={b.id} class="branch" ref={(el) => { blocks.current[b.id] = el; }} style={{ '--bc': BRANCH_COLOR[b.id] }}>
          <div class="branch-h"><b>{b.name}</b><span>{b.blurb}</span></div>
          <BranchTree branch={b.id} sel={sel} onSel={setSel} />
        </div>
      ))}
      {sel && <NodeDetail r={RESEARCH_BY_ID[sel]} onClose={() => setSel(null)} />}
    </>
  );
}

function BranchTree({ branch, sel, onSel }: { branch: Branch; sel: string | null; onSel: (id: string) => void }) {
  const s = game.s;
  const nodes = RESEARCH.filter((r) => r.branch === branch);
  const rows = Math.max(...nodes.map((r) => r.y)) + 1;
  const H = rows * ROW_H + (rows - 1) * GAP;
  const cx = (x: number) => ((x + 0.5) / 3) * 100;
  const cy = (y: number) => y * (ROW_H + GAP) + ROW_H / 2;
  return (
    <div class="tree" style={{ gridTemplateRows: `repeat(${rows}, ${ROW_H}px)`, rowGap: `${GAP}px` }}>
      <svg class="links" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
        {nodes.flatMap((r) => r.req.filter((q) => RESEARCH_BY_ID[q].branch === branch).map((q) => {
          const a = RESEARCH_BY_ID[q];
          const lit = s.research.includes(q);
          return (
            <line key={r.id + q} x1={cx(a.x)} y1={cy(a.y)} x2={cx(r.x)} y2={cy(r.y)}
              stroke={lit ? BRANCH_COLOR[branch] : 'rgba(120,150,255,0.22)'} stroke-width="2" vector-effect="non-scaling-stroke"
              stroke-dasharray={lit ? undefined : '4 4'} />
          );
        }))}
      </svg>
      {nodes.map((r) => {
        const done = s.research.includes(r.id);
        const avail = researchAvailable(s, r.id);
        const afford = avail && s.data >= r.cost;
        const ext = r.req.filter((q) => RESEARCH_BY_ID[q].branch !== branch && !s.research.includes(q));
        return (
          <button
            key={r.id}
            class={`node ${done ? 'done' : avail ? 'avail' : 'locked'} ${afford ? 'afford' : ''} ${sel === r.id ? 'sel' : ''}`}
            style={{ gridColumn: r.x + 1, gridRow: r.y + 1, '--bc': BRANCH_COLOR[branch] }}
            onClick={() => onSel(r.id)}
          >
            <span class="nm">{r.gate && !featureOpen(s, r.gate) && <IconLock />}{r.name}</span>
            <span class="c num">{done ? '✓' : <><IconData />{fmtNum(r.cost)}</>}</span>
            {ext.length > 0 && !done && <span class="ext" title="Needs research from another branch" style={{ '--xc': BRANCH_COLOR[RESEARCH_BY_ID[ext[0]].branch] }} />}
          </button>
        );
      })}
    </div>
  );
}

function NodeDetail({ r, onClose }: { r: ResearchDef; onClose: () => void }) {
  const s = game.s;
  const done = s.research.includes(r.id);
  const avail = researchAvailable(s, r.id);
  const afford = avail && s.data >= r.cost;
  const short = r.cost - s.data;
  const gated = r.gate && !featureOpen(s, r.gate) ? RUNG[r.gate] : null;
  return (
    <div class="node-detail" style={{ '--bc': BRANCH_COLOR[r.branch] }}>
      <div class="row">
        <h3 class="grow">{r.name}</h3>
        <button class="x-btn" aria-label="Close" onClick={onClose}>✕</button>
      </div>
      <p>{r.desc}</p>
      {r.req.length > 0 && !done && (
        <div class="reqs">
          {r.req.map((q) => {
            const ok = s.research.includes(q);
            return <span key={q} class={ok ? 'ok' : ''} style={{ '--bc': BRANCH_COLOR[RESEARCH_BY_ID[q].branch] }}>{ok ? '✓' : '○'} {RESEARCH_BY_ID[q].name}</span>;
          })}
        </div>
      )}
      {done ? (
        <div class="pill" style={{ display: 'inline-block' }}>Researched</div>
      ) : (
        <button class={`buy wide ${afford ? 'ok violet' : ''}`} onClick={() => game.research(r.id)}>
          <span class="x">{gated ? `Star Ladder: opens on collapse ${gated.at}` : !avail ? 'Locked: research the ones above first' : afford ? 'Research' : `Need ${fmtNum(short)} more Data`}</span>
          <span class="c num"><IconData />{fmtNum(r.cost)}</span>
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- refine & publish

function RefineView() {
  const s = game.s;
  const open = refineUnlocked(s);
  const pc = paperCost(s.papers);
  const nextTitle = PAPER_TITLES[s.papers % PAPER_TITLES.length];
  if (!featureOpen(s, 'refine')) return <div style={{ marginTop: '12px' }}><LockedTeaser rung={RUNG.refine} collapses={s.lab ? s.lab.main.collapses : s.collapses} /></div>;
  return (
    <>
      <div class="sec-h" style={{ marginTop: '12px' }}>
        <div>
          <h2 style={{ fontSize: '15px' }}>Refinements</h2>
          <div class="sub">Repeatable upgrades with no cap. Reset on Stellar Collapse.</div>
        </div>
      </div>
      {!open ? (
        <div class="detail">
          <p style={{ margin: '0 0 8px' }}>Unlocks after <b>{REFINE_UNLOCK}</b> research this run ({s.research.length}/{REFINE_UNLOCK}).</p>
          <div class="bar"><i style={{ width: `${Math.min(1, s.research.length / REFINE_UNLOCK) * 100}%` }} /></div>
        </div>
      ) : (
        REFINEMENTS.map((r) => {
          const l = s.refine[r.id] ?? 0;
          const c1 = refineCost(s, r.id);
          const nMax = refineMaxAffordable(s, r.id);
          return (
            <div key={r.id} class="refine" style={{ '--bc': r.color }}>
              <div class="info">
                <div class="row"><b class="grow">{r.name}</b><span class="pill num">Lv {l}</span></div>
                <div class="sub">{r.per} per level{l > 0 && <> · <b class="now">{r.effect(l)}</b></>}</div>
              </div>
              <div class="btns">
                <button class={`buy ${c1 <= s.data ? 'ok violet' : ''}`} onClick={() => game.refine(r.id, 1)}>
                  <span class="x">+1</span><span class="c num">{fmtNum(c1)}</span>
                </button>
                <button class={`buy ${nMax > 1 ? 'ok violet' : ''}`} onClick={() => game.refine(r.id, 0)}>
                  <span class="x">Max</span><span class="c num">{nMax > 0 ? `+${nMax}` : '—'}</span>
                </button>
              </div>
            </div>
          );
        })
      )}

      <div class="sec-h" style={{ marginTop: '16px' }}>
        <div>
          <h2 style={{ fontSize: '15px' }}>Publish</h2>
          <div class="sub">Write up your results. Citations are forever.</div>
        </div>
      </div>
      <div class="paper">
        <div class="kv">
          <span>Papers published</span><span>{s.papers}</span>
          <span>Citation bonus (permanent)</span><span style={{ color: 'var(--gold)' }}>energy ×{Math.pow(PAPER_ENERGY, s.papers).toFixed(2)}</span>
          <span>Each paper</span><span>+1 Quark · energy ×{PAPER_ENERGY.toFixed(2)}</span>
        </div>
        <div class="title">“{nextTitle}”</div>
        <button class={`buy wide ${pc <= s.data ? 'ok gold' : ''}`} onClick={() => game.publish()}>
          <span class="x">{pc <= s.data ? 'Publish paper' : `Need ${fmtNum(pc - s.data)} more Data`}</span>
          <span class="c num"><IconData />{fmtNum(pc)}</span>
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- scientists

function StaffView() {
  const s = game.s;
  return (
    <>
      <div class="sub" style={{ margin: '12px 2px 10px', fontSize: '11px', color: 'var(--muted)' }}>
        Recruit with Quarks (from discoveries and papers), train with Data. Scientists stay through Collapse.
      </div>
      {!featureOpen(s, 'scientists') && <div style={{ marginBottom: '10px' }}><LockedTeaser rung={RUNG.scientists} collapses={s.lab ? s.lab.main.collapses : s.collapses} /></div>}
      {SCIENTISTS.map((sc) => {
        const lvl = s.scientists[sc.id] ?? 0;
        if (!scientistAvailable(s, sc.id)) {
          // only tease the next one or two, so the list grows as you climb
          const i = SCIENTISTS.filter((x) => !scientistAvailable(s, x.id)).indexOf(sc);
          if (i > 1) return null;
          return (
            <div key={sc.id} class="sci locked away" style={{ '--c': sc.color }}>
              <div class="face">?</div>
              <div>
                <div class="n">{sc.title}</div>
                <div class="b">{(() => {
                  const what = sc.unlockIf ? `you have ${sc.unlockText}` : `you discover ${ELEMENT_BY_SYM[sc.unlock!].name}`;
                  return featureOpen(s, 'scientists') ? `Joins when ${what}.` : `Joins with the Collaboration (collapse ${RUNG.scientists.at}), once ${what}.`;
                })()}</div>
              </div>
            </div>
          );
        }
        const recruitOk = s.quarks >= sc.recruitQuarks;
        const lvCost = sc.levelCost(lvl);
        const top = sc.max !== undefined && lvl >= sc.max;
        return (
          <div key={sc.id} class={`sci ${lvl ? '' : 'locked'}`} style={{ '--c': sc.color }}>
            <div class="face">{sc.initials}</div>
            <div>
              <div class="row">
                <div class="grow">
                  <div class="n">{sc.name}</div>
                  <div class="y">{sc.years} · {sc.title}</div>
                </div>
                {lvl > 0 && <span class="pill">Lv {lvl}{sc.max !== undefined ? ` / ${sc.max}` : ''}</span>}
              </div>
              <div class="b">{sc.bio}</div>
              <div class="p">{lvl ? <>{sc.perk(lvl)} {!top && <span style={{ opacity: 0.6 }}>→ {sc.perk(lvl + 1)}</span>}</> : `Perk: ${sc.perk(1)}`}</div>
              {(sc.id === 'adams' || sc.id === 'ulam') && lvl > 0 && <div class="b" style={{ marginTop: '4px' }}>He works from the {sc.id === 'adams' ? 'Collider' : 'Reactor'} tab.</div>}
              {lvl === 0 ? (
                <button class={`buy wide ${recruitOk ? 'ok' : ''}`} onClick={() => game.recruit(sc.id)}>
                  <span class="x">Recruit</span>
                  <span class="c num"><IconQuark />{sc.recruitQuarks}</span>
                </button>
              ) : top ? (
                <button class="buy wide" disabled>
                  <span class="x">Fully trained</span>
                </button>
              ) : (
                <button class={`buy wide ${s.data >= lvCost ? 'ok violet' : ''}`} onClick={() => game.levelScientist(sc.id)}>
                  <span class="x">Train → Lv {lvl + 1}</span>
                  <span class="c num">{fmtNum(lvCost)} Data</span>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- shared

/** On/off switch for an automation, shown wherever that automation acts. */
export function AutoChip({ k, label }: { k: 'autoBuy' | 'autoUpgrade' | 'autoResearch' | 'autoRebuild'; label: string }) {
  const on = game.s.settings[k];
  return (
    <button class={`auto-chip ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => game.setSetting(k, !on)}>
      <i />{label}
    </button>
  );
}
