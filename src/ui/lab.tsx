import { useState } from 'preact/hooks';
import { fmtNum } from '../core/format';
import { researchAvailable } from '../core/rules';
import { BRANCH_COLOR, RESEARCH, RESEARCH_BY_ID } from '../data/research';
import { SCIENTISTS } from '../data/scientists';
import { game } from '../game';
import { IconData, IconQuark } from './icons';

const ROW_H = 66;
const GAP = 14;

export function LabPanel() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const [sel, setSel] = useState<string | null>(null);
  const rows = Math.max(...RESEARCH.map((r) => r.y)) + 1;
  const H = rows * ROW_H + (rows - 1) * GAP;
  const cx = (x: number) => ((x + 0.5) / 4) * 100;
  const cy = (y: number) => y * (ROW_H + GAP) + ROW_H / 2;
  const selR = sel ? RESEARCH_BY_ID[sel] : null;

  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Research</h2>
          <div class="sub">Detectors turn collisions into Data. Resets on Stellar Collapse.</div>
        </div>
        <span class="data-badge num"><IconData />{fmtNum(s.data)}</span>
      </div>
      <div class="tree" style={{ gridTemplateRows: `repeat(${rows}, ${ROW_H}px)`, rowGap: `${GAP}px` }}>
        <svg class="links" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
          {RESEARCH.flatMap((r) => r.req.map((q) => {
            const a = RESEARCH_BY_ID[q];
            const done = s.research.includes(q);
            return (
              <line key={r.id + q} x1={cx(a.x)} y1={cy(a.y)} x2={cx(r.x)} y2={cy(r.y)}
                stroke={done ? BRANCH_COLOR[r.branch] : 'rgba(120,150,255,0.25)'} stroke-width="2" vector-effect="non-scaling-stroke"
                stroke-dasharray={done ? undefined : '4 4'} />
            );
          }))}
        </svg>
        {RESEARCH.map((r) => {
          const done = s.research.includes(r.id);
          const avail = researchAvailable(s, r.id);
          const afford = avail && s.data >= r.cost;
          return (
            <button
              key={r.id}
              class={`node ${done ? 'done' : avail ? 'avail' : 'locked'} ${afford ? 'afford' : ''} ${sel === r.id ? 'sel' : ''}`}
              style={{ gridColumn: r.x + 1, gridRow: r.y + 1, '--bc': BRANCH_COLOR[r.branch] }}
              onClick={() => setSel(r.id)}
            >
              <span>{r.name}</span>
              <span class="c num">{done ? '✓ done' : <><IconData />{fmtNum(r.cost)}</>}</span>
            </button>
          );
        })}
      </div>
      {selR && (
        <div class="detail" style={{ marginBottom: '14px', borderColor: BRANCH_COLOR[selR.branch] }}>
          <h3 style={{ color: BRANCH_COLOR[selR.branch] }}>{selR.name}</h3>
          <p>{selR.desc}</p>
          {s.research.includes(selR.id) ? (
            <div class="pill">Researched</div>
          ) : (
            <button class={`buy wide ${researchAvailable(s, selR.id) && s.data >= selR.cost ? 'ok violet' : ''}`} onClick={() => game.research(selR.id)}>
              <span class="x">{researchAvailable(s, selR.id) ? 'Research' : 'Needs: ' + selR.req.map((q) => RESEARCH_BY_ID[q].name).join(', ')}</span>
              <span class="c num">{fmtNum(selR.cost)} Data</span>
            </button>
          )}
        </div>
      )}

      <div class="sec-h" style={{ marginTop: '6px' }}>
        <div>
          <h2>Scientists</h2>
          <div class="sub">Recruit with Quarks, train with Data. They stay through Collapse.</div>
        </div>
      </div>
      {SCIENTISTS.map((sc) => {
        const lvl = s.scientists[sc.id] ?? 0;
        const recruitOk = s.quarks >= sc.recruitQuarks;
        const lvCost = sc.levelCost(lvl);
        return (
          <div key={sc.id} class={`sci ${lvl ? '' : 'locked'}`} style={{ '--c': sc.color }}>
            <div class="face">{sc.initials}</div>
            <div>
              <div class="row">
                <div class="grow">
                  <div class="n">{sc.name}</div>
                  <div class="y">{sc.years} · {sc.title}</div>
                </div>
                {lvl > 0 && <span class="pill">Lv {lvl}</span>}
              </div>
              <div class="b">{sc.bio}</div>
              <div class="p">{lvl ? sc.perk(lvl) : `Perk: ${sc.perk(1)}`}</div>
              {lvl === 0 ? (
                <button class={`buy wide ${recruitOk ? 'ok' : ''}`} onClick={() => game.recruit(sc.id)}>
                  <span class="x">Recruit</span>
                  <span class="c num"><IconQuark />{sc.recruitQuarks}</span>
                </button>
              ) : (
                <button class={`buy wide ${s.data >= lvCost ? 'ok violet' : ''}`} onClick={() => game.levelScientist(sc.id)}>
                  <span class="x">Train → {sc.perk(lvl + 1)}</span>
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
