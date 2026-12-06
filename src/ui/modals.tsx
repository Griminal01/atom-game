import { useEffect, useState } from 'preact/hooks';
import { fmtEnergy, fmtNum, fmtTime } from '../core/format';
import { DISCOVERY_BONUS, discoveryMult, stardustGain } from '../core/rules';
import { deserialize, serialize } from '../core/save';
import { CATEGORY_COLOR, ELEMENT_BY_SYM, ORIGIN_LABEL } from '../data/elements';
import { game, type Modal } from '../game';
import { nucleusDataUrl } from '../render/textures';
import { IconBolt, IconData, IconDust, IconQuark } from './icons';
import { LabDone, LabStart } from './experiments';
import { Explain } from './explain';
import { FloodDone, FloodView, NovaConfirm } from './nova';
import { applyUpdate, check as checkUpdate, fmtBuild, updateState } from '../platform/update';
import { RUNG, rungsAt } from '../data/ladder';
import { STARS, STAR_BY_ID, defaultStar, fmtTemp, starsUnlocked } from '../data/stars';
import { LadderReveal, StarLine, StarOrb, starColor } from './star';

export function Modals() {
  game.version.value;
  const m = game.modal.value;
  if (!m) return null;
  // the collapse confirmation and the intro shouldn't close on a stray backdrop tap
  const sticky = m.k === 'intro' || m.k === 'collapse' || m.k === 'discovery' || m.k === 'nova' || m.k === 'flood' || m.k === 'floodDone';
  return (
    <div class="backdrop" onClick={(e) => { if (!sticky && e.target === e.currentTarget) game.closeModal(); }}>
      <div class="modal" role="dialog" aria-modal="true">
        <Body m={m} />
      </div>
    </div>
  );
}

function Body({ m }: { m: Modal }) {
  switch (m.k) {
    case 'discovery': return <Discovery sym={m.sym} quarks={m.quarks} />;
    case 'codex': return <Codex sym={m.sym} />;
    case 'offline': return <Offline m={m} />;
    case 'settings': return <Settings />;
    case 'intro': return <Intro page={m.page} />;
    case 'collapse': return <CollapseConfirm />;
    case 'collapsed': return <Collapsed gain={m.gain} />;
    case 'labStart': return <LabStart kind={m.kind} id={m.id} />;
    case 'labDone': return <LabDone result={m.result} />;
    case 'explain': return <Explain id={m.id} beat={m.beat} />;
    case 'nova': return <NovaConfirm />;
    case 'flood': return <FloodView />;
    case 'floodDone': return <FloodDone r={m.r} />;
  }
}

function Tile({ sym, unknown }: { sym: string; unknown?: boolean }) {
  const e = ELEMENT_BY_SYM[sym];
  return (
    <div class={`big-tile ${unknown ? 'unknown' : ''}`} style={{ '--c': CATEGORY_COLOR[e.cat] }}>
      <span class="z">{e.z}</span>
      <span class="m">{e.mass}</span>
      <span class="sym">{unknown ? '?' : e.sym}</span>
      <span class="nm">{unknown ? 'Undiscovered' : e.name}</span>
    </div>
  );
}

function nucleusFor(sym: string): string {
  const e = ELEMENT_BY_SYM[sym];
  const a = Math.max(1, Math.round(parseFloat(e.mass.replace(/[()]/g, ''))));
  return nucleusDataUrl(e.z, Math.max(0, a - e.z), e.z <= 2 ? 22 : e.z <= 10 ? 12 : e.z > 20 ? 4 : 8);
}

function Discovery({ sym, quarks }: { sym: string; quarks: number }) {
  const e = ELEMENT_BY_SYM[sym];
  return (
    <>
      <div class="kicker">New element discovered</div>
      <Tile sym={sym} />
      <h2>{e.name}</h2>
      <div class="lead">Element {e.z} · {ORIGIN_LABEL[e.origin]}</div>
      <div class="fact"><div class="lbl">Did you know</div>{e.fact}</div>
      <div class="rewards">
        <span class="reward" style={{ color: 'var(--gold)' }}><IconBolt color="currentColor" />Energy ×{DISCOVERY_BONUS.toFixed(2)}</span>
        <span class="reward" style={{ color: 'var(--violet)' }}><IconQuark />+{quarks} Quarks</span>
      </div>
      <button class="buy ok wide" onClick={() => game.closeModal()}><span class="x">Continue</span></button>
    </>
  );
}

function Codex({ sym }: { sym: string }) {
  const e = ELEMENT_BY_SYM[sym];
  const found = game.s.discovered.includes(sym);
  return (
    <>
      <div class="kicker">Codex · Element {e.z}</div>
      <Tile sym={sym} unknown={!found} />
      <h2>{found ? e.name : '???'}</h2>
      <div class="lead">{found ? `${e.cat[0].toUpperCase() + e.cat.slice(1)} · ${ORIGIN_LABEL[e.origin]}` : `Made by: ${ORIGIN_LABEL[e.origin]}`}</div>
      {found ? (
        <>
          <img class="nuc-img" src={nucleusFor(sym)} alt={`${e.name} nucleus`} />
          <div class="fact"><div class="lbl">Codex entry</div>{e.fact}</div>
          <div class="fact"><div class="lbl">Made so far</div><span class="num">{fmtNum(game.s.made[sym] ?? 0)} atoms</span></div>
        </>
      ) : (
        <div class="fact"><div class="lbl">Locked</div>Discover {e.name.toLowerCase().replace(/./, (c) => c.toUpperCase())} to read its codex entry. {e.z > 10 ? 'This element is beyond the first star. Later eras of the game will reach it.' : ''}</div>
      )}
      <button class="buy ok wide" onClick={() => game.closeModal()}><span class="x">Close</span></button>
    </>
  );
}

/** A number that rolls up from zero when it first appears. */
function CountUp({ to, fmt, ms = 1400 }: { to: number; fmt: (n: number) => string; ms?: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const frame = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      // ease out, and roll in log space so huge numbers climb through every prefix
      const e = 1 - Math.pow(1 - p, 3);
      setV(to <= 1 ? to * e : Math.pow(10, Math.log10(to) * e));
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{fmt(v)}</>;
}

function Offline({ m }: { m: Extract<Modal, { k: 'offline' }> }) {
  const r = m.rep;
  const total = Object.values(r.result.reactions).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <>
      <div class="kicker">While you were away</div>
      <h2>Welcome back</h2>
      <div class="lead">
        Your collider ran for {fmtTime(r.seconds)}{r.capped ? ' (offline cap reached, raise it with the Offline Capacitor star)' : ''}.
      </div>
      <div class="rewards">
        <span class="reward big" style={{ color: 'var(--gold)' }}><IconBolt color="currentColor" />+<CountUp to={r.result.energy} fmt={fmtEnergy} /></span>
        {r.result.data > 0 && <span class="reward" style={{ color: 'var(--violet)' }}><IconData />+<CountUp to={r.result.data} fmt={fmtNum} ms={1100} /> Data</span>}
      </div>
      <div class="fact" style={{ textAlign: 'center' }}><span class="num"><CountUp to={total} fmt={fmtNum} ms={1700} /></span> nuclear reactions while you were gone</div>
      <button class="buy ok wide" onClick={() => game.closeModal()}><span class="x">Collect</span></button>
    </>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return <button class={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={onClick} />;
}

/** Which version this is, and a way to get the newest one: an installed app has no refresh button. */
function UpdateRow() {
  const st = updateState.value;
  const label = st === 'ready' ? 'Update now' : st === 'checking' ? 'Checking…' : st === 'latest' ? 'Up to date ✓' : st === 'offline' ? 'Offline: try later' : 'Check for updates';
  return (
    <div class={`update-row ${st}`}>
      <div class="grow">
        <div class="ur-k">Version</div>
        <div class="ur-v num">{fmtBuild()}</div>
        {st === 'ready' && <div class="ur-note">A new version has downloaded. Your game is saved first.</div>}
      </div>
      <button class={st === 'ready' ? 'buy ok gold' : 'btn'} disabled={st === 'checking'}
        onClick={() => { if (st === 'ready') applyUpdate(); else void checkUpdate(); }}>
        <span class="x">{label}</span>
      </button>
    </div>
  );
}

function Settings() {
  game.version.value;
  const st = game.s.settings;
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <>
      <h2>Settings</h2>
      <UpdateRow />
      <div class="setting"><span>Sound effects</span><Toggle on={st.sound} onClick={() => game.setSetting('sound', !st.sound)} /></div>
      <div class="setting"><span>Ambient hum</span><Toggle on={st.music} onClick={() => game.setSetting('music', !st.music)} /></div>
      <div class="setting"><span>Haptics</span><Toggle on={st.haptics} onClick={() => game.setSetting('haptics', !st.haptics)} /></div>
      <div class="setting"><span>Reduce motion <small style={{ color: 'var(--muted)', marginLeft: '4px' }}>{st.reduceMotion === 'auto' ? 'follows phone' : ''}</small></span><Toggle on={game.calmMotion()} onClick={() => game.setSetting('reduceMotion', game.calmMotion() ? 'off' : 'on')} /></div>
      <div class="setting">
        <span>Graphics</span>
        <div class="seg">
          {(['low', 'med', 'high'] as const).map((q) => (
            <button key={q} class={st.quality === q ? 'on' : ''} onClick={() => game.setSetting('quality', q)}>{q.toUpperCase()}</button>
          ))}
        </div>
      </div>
      <div class="setting">
        <span>Reaction cards</span>
        <div class="seg">
          {([['compact', 'COMPACT'], ['detailed', 'DETAILED']] as const).map(([n, l]) => (
            <button key={n} class={st.cards === n ? 'on' : ''} onClick={() => game.setSetting('cards', n)}>{l}</button>
          ))}
        </div>
      </div>
      <div class="setting">
        <span>Numbers <small class="num" style={{ color: 'var(--muted)', marginLeft: '4px' }}>{fmtEnergy(4.2e39)}</small></span>
        <div class="seg">
          {([['std', 'NAMED'], ['sci', 'SCI'], ['eng', 'ENG']] as const).map(([n, l]) => (
            <button key={n} class={st.notation === n ? 'on' : ''} onClick={() => game.setSetting('notation', n)}>{l}</button>
          ))}
        </div>
      </div>
      <div class="fact" style={{ marginTop: '12px' }}>
        <div class="lbl">Save data</div>
        <textarea value={text} placeholder="Paste a save here to import, or tap Export." onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        <div class="row" style={{ marginTop: '8px', gap: '8px' }}>
          <button class="btn grow" onClick={async () => {
            game.save();
            const str = serialize(game.s);
            setText(str);
            try { await navigator.clipboard.writeText(str); setMsg('Copied to clipboard.'); } catch { setMsg('Select the text above and copy it.'); }
          }}>Export</button>
          <button class="btn grow" onClick={() => {
            const s = deserialize(text.trim());
            if (!s) { setMsg('That save could not be read.'); return; }
            game.importSave(s);
            setMsg('Save imported.');
          }}>Import</button>
        </div>
        {msg && <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--cyan)' }}>{msg}</div>}
      </div>
      <div class="row" style={{ gap: '8px' }}>
        <button class="btn grow" onClick={() => { game.closeModal(); game.showModal({ k: 'intro', page: 0 }); }}>How to play</button>
        <button class={`btn grow ${confirmReset ? 'on' : ''}`} style={{ color: 'var(--red)', borderColor: 'var(--red)' }} onClick={() => (confirmReset ? game.hardReset() : setConfirmReset(true))}>
          {confirmReset ? 'Tap again to wipe' : 'Reset game'}
        </button>
      </div>
      <div style={{ textAlign: 'center', fontSize: '11px', color: 'var(--muted)', margin: '12px 0 8px' }}>
        Nucleosynth · {fmtTime(game.s.totalTime)} played · best combo {game.s.bestCombo}
      </div>
      <button class="buy ok wide" onClick={() => game.closeModal()}><span class="x">Done</span></button>
    </>
  );
}

const INTRO: { art: string; title: string; text: string }[] = [
  { art: '⚛', title: 'Nucleosynth', text: 'Every atom heavier than hydrogen was forged by fusion, in a star or a collision. Build a collider and make the elements yourself, one nucleus at a time.' },
  { art: '◎', title: 'Fuse', text: 'Reactions turn hydrogen into deuterium, helium, carbon and beyond. Each one releases real energy, measured in electronvolts. Spend it to level up your reactions.' },
  { art: '⟳', title: 'Build the ring', text: 'Heavier nuclei repel harder: each step needs a higher beam energy to beat the Coulomb barrier. Dipoles bend, RF cavities accelerate, quads focus, cryo cools. Placement matters.' },
  { art: '✦', title: 'Play or idle', text: 'Tap the core in time with the beat to build Resonance. Catch the Hoyle resonance when it rings. Or just let it run: your collider keeps going while you\'re away.' },
];

/** The whole game in one line: you hold hydrogen, the rest is waiting. */
const JOURNEY = ['H', 'He', 'C', 'O', 'Fe', 'Au', 'U', 'Og'];
function Journey() {
  return (
    <div class="journey" aria-hidden="true">
      {JOURNEY.map((sym, i) => {
        const e = ELEMENT_BY_SYM[sym];
        return (
          <span key={sym} class={`jt ${i === 0 ? 'have' : ''}`} style={{ '--c': CATEGORY_COLOR[e.cat], '--i': i }}>
            <small>{e.z}</small>{i === 0 ? sym : '?'}
          </span>
        );
      })}
    </div>
  );
}

function Intro({ page }: { page: number }) {
  const p = INTRO[page];
  // first launch: one welcome card, then the guided start teaches by doing
  const first = !game.s.seenIntro;
  const last = first || page === INTRO.length - 1;
  return (
    <>
      {page === 0 ? <Journey /> : <div class="intro-art">{p.art}</div>}
      <h2>{p.title}</h2>
      {page === 0 && <div class="intro-tag">Forge all 118 elements</div>}
      <div class="lead" style={{ fontSize: '14px' }}>{p.text}</div>
      {!first && <div class="dots">{INTRO.map((_, i) => <i key={i} class={i === page ? 'on' : ''} />)}</div>}
      <button class="buy ok wide" onClick={() => {
        if (last) game.closeModal();
        else game.modal.value = { k: 'intro', page: page + 1 };
      }}>
        <span class="x">{first ? 'Begin' : last ? 'Start fusing' : 'Next'}</span>
      </button>
    </>
  );
}

function CollapseConfirm() {
  game.version.value; // subscribe: hook-state components skip parent re-renders under @preact/signals
  const s = game.s;
  const gain = stardustGain(s);
  const n = s.collapses + 1;
  // once every class has burned, the player picks the next star
  const pickable = n >= RUNG.starpick.at;
  const [pick, setPick] = useState(defaultStar(n));
  const next = pickable ? pick : defaultStar(n);
  const choices = STARS.slice(0, starsUnlocked(n));
  return (
    <>
      <div class="kicker" style={{ color: '#ffe8a3' }}>Stellar Collapse</div>
      <h2>Collapse the star?</h2>
      <div class="lead">
        You'll lose this run's energy, reactions, collider and research. You keep {s.discovered.length} discovered elements
        (×{fmtNum(discoveryMult(s), true)} energy), your Quarks and your scientists.
      </div>
      <div class="rewards">
        <span class="reward" style={{ color: '#ffe8a3' }}><IconDust />+{fmtNum(gain)} Stardust</span>
      </div>
      <div class="next-star">
        <StarOrb id={next} size={44} />
        <div class="grow">
          <div class="ns-k">{pickable ? 'Choose the next star' : 'Your next star'}</div>
          <StarLine id={next} />
        </div>
      </div>
      {pickable && (
        <div class="star-pick" role="radiogroup" aria-label="Next star">
          {choices.map((st) => (
            <button key={st.id} role="radio" aria-checked={pick === st.id} class={pick === st.id ? 'on' : ''} onClick={() => setPick(st.id)} title={st.name}>
              <StarOrb id={st.id} size={26} />
              <span>{st.cls.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      )}
      <LadderReveal rungs={rungsAt(s, n)} title="It also brings" />
      <div class="row" style={{ gap: '8px', marginTop: '12px' }}>
        <button class="btn grow" style={{ height: '48px' }} onClick={() => game.closeModal()}>Not yet</button>
        <button class="buy ok gold wide grow" style={{ width: 'auto' }} onClick={() => { game.closeModal(); game.collapse(pickable ? pick : undefined); }}><span class="x">Collapse</span></button>
      </div>
    </>
  );
}

function Collapsed({ gain }: { gain: number }) {
  const s = game.s;
  const st = STAR_BY_ID[s.star] ?? STARS[0];
  const rungs = rungsAt(s, s.collapses);
  const first = s.collapses === 1;
  const goCollider = rungs.some((r) => r.feature === 'steering');
  const goChart = rungs.some((r) => r.feature === 'sprocess' || r.feature === 'hotcell' || r.feature === 'autoaim');
  return (
    <>
      <div class="kicker" style={{ color: starColor(st) }}>A new star ignites · Star {s.collapses + 1}</div>
      <div class="ignite"><StarOrb id={st.id} size={96} pulse={!game.calmMotion()} /></div>
      <h2 style={{ color: starColor(st), marginBottom: '2px' }}>{st.name}</h2>
      <div class="sub" style={{ textAlign: 'center', marginBottom: '8px' }}>{st.cls} · {fmtTemp(st.temp)} · like {st.like}</div>
      <div class="lead">{st.fact}</div>
      <div class="rewards">
        <span class="reward" style={{ color: '#ffe8a3' }}><IconDust />+{fmtNum(gain)} Stardust</span>
      </div>
      <LadderReveal rungs={rungs} title="New on the Star Ladder" />
      {first && <div class="lead" style={{ marginTop: '10px' }}>Spend Stardust on the constellation in the Cosmos tab. Each lit star is permanent. Look for Cosmic Rays: some elements can't be made in stars at all.</div>}
      <button class="buy ok gold wide" style={{ marginTop: '12px' }} onClick={() => { game.closeModal(); game.tab.value = goChart ? 'chart' : goCollider ? 'collider' : 'cosmos'; game.bump(); }}>
        <span class="x">{goChart ? 'Open the Chart' : goCollider ? 'Open the Collider' : 'Open the Cosmos'}</span>
      </button>
    </>
  );
}
