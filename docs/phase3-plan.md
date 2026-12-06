# Phase 3: Past the Iron Wall (s-process, Chart of Nuclides, decay heat)

Written December 2026, after the Star Ladder, star classes, beam steering, compact cards and
the update flow were added. This plan checks Phase 3 against everything built since the
original plan.

## Where the game stands

- **Phase 1 and 2 are done.** H → Fe with two rings, about 70 research nodes, 8 scientists,
  the Iron Wall (photodisintegration, core mass, collapse bonus at 1.44 M☉), experiments,
  the daily experiment, and achievements.
- **The Star Ladder** opens one feature per collapse:

  | Collapse | Opens |
  |---|---|
  | 1 | Constellation and Automation |
  | 2 | Scientists |
  | 3 | Steering |
  | 4 | Refine |
  | 5 | Experiments |
  | 8 | Star pick |

- **Star classes** (G K A B M O WR LBV) are cosmetic only so far.
- **Bot campaign:** Fe at about 78 h (collapse 27). After that every run repeats for about
  6 h with nothing new. Phase 3 fills that gap.
- **Fixed points carried into Phase 3:**
  - Energy reaches about 10⁵⁰ eV per run.
  - Atom stocks are 10¹⁷–10⁴⁰.
  - Discovering an element is worth ×1.15 energy, compounding.
  - The iron core is capped at 3×10¹⁸ atoms (the Chandrasekhar mass).

## What changed against the original plan

| Original Phase 3 idea | Now |
|---|---|
| s-process on a Chart of Nuclides board | Kept. It is the heart of the phase and gets its own **Chart** tab. |
| Neutron sources ¹³C(α,n) and ²²Ne(α,n) | Kept, as normal Reactor cards in a new **s-process** era. They use compact cards and the PLC auto-buy like every other reaction. |
| "Choose branch points" | Branch points are decided by **neutron density**: real half-lives against real capture cross-sections. The player sets the density through the mix of the two neutron sources. **Star classes now matter here**: low-mass AGB stars favour ¹³C, massive stars favour ²²Ne. This is the first mechanical effect of the star picker. |
| Real-time decay and RTG income | Branch isotopes that decay instead of capturing really decay on the game clock (1 day = 5 s, as with ⁵⁶Ni/⁵⁶Co): ⁶⁰Co 2.7 h, ⁶³Ni 51 h, ¹⁵¹Sm 46 h, ²¹⁰Po 11 min. Their heat is income. A **Hot Cell** (Star Ladder) seals them into an RTG that **keeps heating through collapses**. |
| Elements 27–83 | Co and Ni already come from ⁵⁶Ni decay. Phase 3 adds Cu → Bi (55 elements), plus **Po** as the finale: it forms in the real Pb–Bi termination cycle. |
| Scientists | Paul Merrill (Tc in red giants, 1952), Alastair Cameron (Chalk River report, 1957), Franz Käppeler (measured the cross-sections). |
| New Star Ladder rungs past 8 | Counted from the collapse when **iron was first found**, so they always land right after Fe, whatever collapse that is (see below). |
| Rebalance to about 3 weeks to Bi | Bot target: Bi at about 200–230 h (Fe stays at about 78 h). Same 3:1 ratio as the original "Fe 1 week, Bi 3 weeks". |

## The mechanic

### 1. Neutron sources (Reactor, era "s-process")

- **¹³C Pocket**: ¹²C + α → ¹⁶O + n, Q = +2.2 MeV.
  - Uses carbon and helium.
  - Gives a low neutron density (about 10⁸ cm⁻³).
- **²²Ne Burner**: ¹⁴N + 2α → ²²Ne, then ²²Ne + α → ²⁵Mg + n, Q = −0.48 MeV.
  - Endothermic, and the captures repay it.
  - Uses the nitrogen stock, which has had little use until now.
  - Gives a high neutron density (about 10¹⁰ cm⁻³).
- Neutrons cannot be stored (a free neutron decays in about 15 minutes). Each step's neutrons are
  captured by the nuclei in the s-process zone or lost to light "poisons".

### 2. Seeds and metallicity

- Seeds are iron-56: in the real s-process, iron left by earlier stars.
- **Metallicity:** at every collapse the iron core goes into a seed pool (`metal`). The pool
  keeps 60% of its old contents plus the new core. The next star is born with those seeds.
- The seed valve draws from the pool first, then from this run's own core. Feeding the core
  **relieves photodisintegration**, so the Iron Wall finally has an answer.
- Collapsing at the Chandrasekhar mass now pays twice: more Stardust and more seeds.

### 3. The capture chain (the Chart of Nuclides)

- **The chain:** 58 stations, Fe (26) to Bi (83). One station per element, on the real
  s-process path. Each station has:
  - an entry mass number;
  - the captures needed to climb to its β-unstable exit;
  - a capture "resistance" t = Σ 1/σ, from 30 keV cross-sections in mb.
- **Neutron sharing:** neutrons go to stations in proportion to σ × atoms (max-min shares are
  not needed, because capture is proportional). Lost neutrons count as a poison term.
- **Exposure:**
  - Flux per atom: Φ = neutrons / (Σσx + poison).
  - Atoms leave a station at rate Φ/t.
- **Magic bottlenecks emerge from the physics.** Sr-88 (N = 50), Ba-138 (N = 82) and
  Pb-208 (N = 126) have tiny cross-sections, so matter piles up there. The player's
  abundance chart grows the three real s-process peaks without any scripting.
- **Termination:** Bi-209 + n → Bi-210 → Po-210, which α-decays back to Pb-206. This is the
  real Pb–Bi cycle, and it is where Po is discovered.
- **Discovery thresholds (as built):**
  - Atoms made are lifetime counts, so every star's exposure adds to the same bars.
  - Elements are found strictly in chain order (`after` on each s-discovery).
  - Only nuclei at or behind the frontier count towards `made`, so a deep overshoot can't
    pre-fill the bars and pop the rest of the chain at once.
  - Cu → Y climbs geometrically from 1e11 to about 1.6e17, which is as far as the first star's
    neutrons reach (~2e19 captures).
  - Past Y, each element costs a neutron exposure `S_COST0 · S_GROW^(z−40)` (8e18, ×1.16
    per element), shared over the captures per seed its aim needs. The bar shows that cost
    divided by `aimTau`. ²¹⁰Po's bar is shorter.
  - The ¹³C pocket and ²²Ne burner are `stellar` channels. Their rate comes from level,
    milestones and the s-process upgrades only, never from collider luminosity or beam.
  - Bot campaign from the 96 h save, with 12 h runs:

    | Collapse | Captures | Frontier |
    |---|---|---|
    | 32 | 2e19 | Sr |
    | 33 | 1e20 | Mo |
    | 34 | 8e20 | I |
    | 35 | 4e21 | Tb |
    | 36 | 8e21 | Ta |
    | 37 | — | Bi at **≈199 h** |

    That is at the low end of the 200–230 h target. Captures grow about 4× per run while the
    Neutron Physics research and scientists are being bought, then about 2× per run after.

### 4. Aim (the one big control)

- **Aim exposure** sets the neutrons per seed: seed feed = neutrons / τ.
  - Few neutrons per seed makes light s-elements (the weak component).
  - Many makes lead (the strong component).
- The UI shows "Aim: Ba (needs about 80 n/seed)". Tapping any element on the chart sets the
  aim to reach it.
- Aiming too far wastes neutrons on poisons. Aiming too short floods the chain with seeds that
  never reach the target.

### 5. Branch points (real half-lives, real cross-sections)

- **The branch points:** ⁶⁰Co, ⁶³Ni, ⁸⁵Kr, ¹³⁴Cs, ¹⁴⁷Pm, ¹⁵¹Sm, ¹⁷⁰Tm, ¹⁸⁵W, ²⁰⁴Tl.
- **Capture probability:** p = R/(R+λ), where R = n_n·σ·v_T, and n_n is set by the source
  mix (10⁸ to 10¹⁰ cm⁻³).
- **Capture route:** uses extra neutrons and charts extra isotopes on the Chart.
- **Decay route:** the atom waits in a radioactive stock that decays on the game clock. It
  gives decay heat and is fuel for the Hot Cell.
- **Isotopes charted:** every isotope cell the flow has passed (main path plus capture routes)
  adds **+1% energy**, forever. Some cells only appear at high neutron density, so the source
  mix is worth changing now and then.

### 6. Hot Cell (RTG)

- Seal the parked radioactive isotopes of a branch into the Hot Cell.
- They decay with their real (scaled) half-lives. Their heat gives an energy multiplier,
  1 + 0.1·log₁₀(1 + heat).
- The Hot Cell **survives collapses**, giving the next run a warm start.
- **The trade-off:** short half-life = hot and brief (²¹⁰Po, ⁶⁰Co). Long = gentle and lasting
  (⁶³Ni, ¹⁵¹Sm). This is the real RTG design trade-off that led NASA to pick ²³⁸Pu.

## Star Ladder, Phase 3 rungs

Counted from `ironAt`, the collapse count when Fe was first discovered. Existing saves that
already have Fe get `ironAt = collapses`, so the rungs start at their next collapse.

| Rung | Opens | Where |
|---|---|---|
| Fe + 1 | **Neutron Capture**: ¹³C Pocket, the Chart tab, metallicity seeds | Reactor, Chart |
| Fe + 2 | **The Hot Cell**: seal isotopes into an RTG that survives collapses | Chart |
| Fe + 3 | **Exposure Controller** (PLC): auto-aim at your next discovery | Chart |

- The ²²Ne Burner unlocks on discovering zinc, through the normal channel-unlock path.
- The research branch "Neutron Physics" (8 nodes) is gated on Neutron Capture.

## How it fits the existing systems

- **Iron Wall:** the s-process eats core iron once the seed pool is empty, which lowers
  photodisintegration. Collapse at 1.44 M☉ also feeds the next star's seeds.
- **Star classes:** each class gets an s-process profile (¹³C ×, ²²Ne ×, one fact). For example,
  A-type stars (1.5–3 M☉) are the classic main s-process AGB stars, and K and M dwarfs have
  never reached the AGB in the universe's age. Picking a star now changes how a run plays.
- **Steering and PID:** no change. Auto-aim is a second PLC loop on the Star Ladder, in the
  same control-room theme.
- **Automation:** the PLC auto-buy covers the neutron-source cards. Interlocks and the grant
  committee need no change.
- **Compact cards:** the new era shows in the Reactor like the others. The Chart has its own
  compact layout.
- **Scientists:** three join on Tc, Sr and Ba (gated by the Collaboration rung, as now).
- **Achievements:** Cu, the Sr/Ba/Pb peaks, Tc ("Merrill's Star"), Au ("Fool's Gold": the
  s-process makes only about 6% of gold), Pb, Bi, Po, isotopes charted, and the Hot Cell.
- **Experiments and Daily:** no new experiment in this pass. A later "Population III" (no seeds)
  experiment fits naturally.
- **Tutorial:** no new forced steps. The Chart opens with a short explainer card, and the Star
  Ladder reveal points to it.
- **Update flow and saves:** new state fields get migrated in. The save version is unchanged
  (additive fields).
- **Offline:** the same tick in coarse steps. Stations are processed heaviest-first, so the
  flow moves at most one station per step and the neutron budget can't be overspent.

## Build order

1. **P3a sim:** neutron isotope, the two channels, station data, `sprocess()` in the tick,
   metallicity at collapse, branch points and their decay, the Hot Cell, discoveries Cu → Po,
   ladder rungs relative to `ironAt`, migration, unit tests.
2. **P3b UI:**
   - The Chart tab: a pannable N–Z board with the valley, magic lines, flow glow, branch
     diamonds and an aim marker.
   - Aim control, branch list, Hot Cell, and the abundance-peaks chart.
   - Reactor era, Star Ladder reveals, scientists, research and achievements.
3. **P3c balance:** the bot aims and seals. Run the campaign from the 96 h save to Bi.
   Run tests, take S24 screenshots, commit and push.
