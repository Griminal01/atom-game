import { nextDiscovery } from '../core/rules';
import { CATEGORY_COLOR, ELEMENTS, type Category } from '../data/elements';
import { game } from '../game';

const LEGEND: [Category, string][] = [
  ['nonmetal', 'Non-metal'], ['noble', 'Noble gas'], ['alkali', 'Alkali'], ['alkaline', 'Alkaline earth'],
  ['metalloid', 'Metalloid'], ['halogen', 'Halogen'], ['transition', 'Transition'], ['post', 'Post-transition'],
  ['lanthanide', 'Lanthanide'], ['actinide', 'Actinide'],
];

export function TablePanel() {
  game.version.value;
  const s = game.s;
  const next = nextDiscovery(s)?.sym;
  const found = new Set(s.discovered);
  return (
    <>
      <div class="sec-h">
        <div>
          <h2>Periodic Table</h2>
          <div class="sub">Tap any element for its codex entry.</div>
        </div>
      </div>
      <div class="ptable">
        {ELEMENTS.map((e) => (
          <button
            key={e.z}
            class={`el ${found.has(e.sym) ? 'found' : ''} ${next === e.sym ? 'next' : ''}`}
            style={{ gridColumn: e.col, gridRow: e.row > 7 ? e.row + 1 : e.row, '--c': CATEGORY_COLOR[e.cat] }}
            onClick={() => game.showModal({ k: 'codex', sym: e.sym })}
          >
            {e.sym}
          </button>
        ))}
        <div class="spacer" style={{ gridRow: 8 }} />
      </div>
      <div class="table-foot">
        <span class="num">{s.discovered.length} / 118 discovered</span>
        <span class="sub" style={{ color: 'var(--muted)', fontSize: '11px' }}>+15% energy each</span>
      </div>
      <div class="bar" style={{ height: '8px' }}><i style={{ width: `${(s.discovered.length / 118) * 100}%` }} /></div>
      <div class="legend">
        {LEGEND.map(([c, l]) => <span key={c}><i style={{ '--c': CATEGORY_COLOR[c] }} />{l}</span>)}
      </div>
    </>
  );
}
