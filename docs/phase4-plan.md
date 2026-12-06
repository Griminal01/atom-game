# Phase 4: Supernova (r-process, remnants, actinides, decay chains)

Written December 2026, after Phase 3 (s-process to Bi and Po), the bug pass and the
"How it works" guides. This plan checks Phase 4 against everything built since the original
plan. It is now built (P4a–P4c); the bot campaign's results are under
[Balance results](#balance-results-p4c). Decisions that are Josh's to make are collected at the end.

## Where the game stands

- **Phases 1–3 are done.** H → Po: 84 elements over two rings, the Iron Wall, the s-process on
  the Chart of Nuclides, branch points, and the Hot Cell.
- **One prestige layer:** Stellar Collapse → Stardust → the 17-star constellation.
- **The Star Ladder** opens features by collapse count:

  | Collapse | Opens |
  |---|---|
  | 1 | Constellation and Automation |
  | 2 | Scientists |
  | 3 | Steering |
  | 4 | Refine |
  | 5 | Experiments |
  | 8 | Star pick |
  | Fe + 1 | Neutron Capture |
  | Fe + 2 | The Hot Cell |
  | Fe + 3 | Exposure Controller |

- **Star classes:**
  - G, K and A are low-mass stars; B, M, O, WR and LBV are massive.
  - The star pick has mattered since Phase 3 (s-process source profiles).
- **Bot campaign:**
  - Fe at about 78 h.
  - Bi at about 199 h (collapse 37), with Po shortly after.
  - Runs take about 12 h by then.
- **After Po there is nothing left to discover by stars alone.** The next eight elements
  (At, Rn, Fr, Ra, Ac, Th, Pa, U) are radioactive. Th and U are made only in the r-process;
  the other six exist in nature only as **daughters in the decay chains of Th and U**.
  That fact shapes this whole phase.
- **Pacing anchors:** the original plan put Bi at about 3 weeks and U at about 5 weeks. Bot
  hours have run at about 66 h per "week" of a typical player since Phase 2, so Phase 4 should
  take about **130–150 bot hours** and end around **335–350 h**.

## What changed against the original plan

| Original Phase 4 idea | Now |
|---|---|
| Supernova prestige, currency Remnant Mass | Kept. It is a **second layer above Stellar Collapse**, rarer and bigger, and it only happens to **massive stars**, so the star pick becomes the gate. |
| Choose a neutron star or black hole remnant | Decided by the **mass of the star you collapse**, as in reality: red and blue supergiants (M, B) leave neutron stars; O, Wolf–Rayet and LBV stars leave black holes. The choice is still yours, through the star pick, and each remnant opens a different perk branch. |
| r-process: a neutron flood makes Po → U | The flood is the **Supernova itself**: a short interactive event on the Chart. It makes Th and U directly. Po → Ac and Pa come from **decay chains**, which is how they really exist in nature. |
| Actinides | Phase 4 ends at U (Z = 92) plus all six chain daughters. Np → Fm (neutron capture in reactors and bombs) moves to the start of Phase 5, where the collider comes back for superheavies. |
| Decay chains U-238 → Pb-206 | They are the core of the phase: four real series, real half-lives and branching ratios, **secular equilibrium** deciding the discovery order, and permanent decay heat. |
| (new) Fission | **Oklo Pile**: a natural fission reactor channel that burns your U-235 for a lot of energy and spare neutrons. Burning it is a trade-off, because U-235 is also the parent of Pa, Ac and Fr. |

### A note on honesty (for the codex)

- Ordinary supernovae make only the light r-process (up to about A = 130), from the
  neutrino-driven wind.
- The only **confirmed** site of the full r-process is merging neutron stars (GW170817, 2017).
  That is kept for Phase 5's Kilonova.
- Phase 4 uses the two **proposed** supernova-type sites, which happen to match our two
  remnants:
  - **Magnetorotational supernovae:** fast-spinning, highly magnetised cores that leave
    neutron stars (magnetars).
  - **Collapsars:** cores that collapse to black holes and drive winds from their accretion disks.
- The codex says plainly that where gold and uranium are made is still argued about. That
  sets up the Kilonova reveal.

## The mechanic

### 1. Going Supernova (Cosmos)

**When it opens:**
- Po is discovered (the end of Phase 3).
- The current star is massive (B, M, O, WR or LBV).
- The iron core has reached **1.44 M☉**, the Chandrasekhar limit.

When all three hold, the Cosmos tab offers **Supernova** next to Collapse. A low-mass star
still just collapses (in reality it ends as a white dwarf).

**What it resets** (recommended; see the open decisions):
- Everything a Stellar Collapse resets.
- **Stardust and the constellation.**

**What it keeps:**
- Discoveries and the collapse count, so Star Ladder rungs never close again.
- Scientists, achievements, Quarks and papers.
- The Hot Cell, isotopes charted, the metallicity seed pool and guides.
- All actinide stocks.

**Real-physics extras:**
- The supernova adds a large dose of iron-group seeds to the metallicity pool. Real
  core-collapse supernovae eject about 0.07 M☉ of ⁵⁶Ni, so the next stars start richer.
- The cinematic:
  1. The core implodes and the shock bounces out.
  2. A neutrino flash: 99% of the energy leaves as neutrinos. SN 1987A sent about 25 of them
     into three detectors on Earth.
  3. The ejecta blows outward, and the Neutron Flood starts on the Chart.

**Remnant Mass:**
- RM = ⌊ (Stardust earned since the last supernova ÷ SN_BASE)^0.35 × perks ⌋.
- The first supernova pays about 5–10 RM. SN_BASE and the exponent are set by the bot.
- Calibration target: with Remnant perks, a player regains their old constellation within
  **about 3 collapses** of a supernova, about a quarter of a supernova cycle.

### 2. Remnants (Cosmos › Remnants)

- **What you get:** every supernova leaves a remnant in your **Remnant Field**: a pulsar (neutron
  star, 1.3–2.1 M☉) or a black hole (5–20 M☉), drawn as a small animated field in the Cosmos tab.
  Remnants are permanent. Phase 5 pairs them up as merging binaries.
- **Which one:**

  | Star | Remnant | Why |
  |---|---|---|
  | M (red supergiant, like Betelgeuse) | Neutron star | The classic type II supernova progenitor |
  | B (blue supergiant, like Rigel) | Neutron star | SN 1987A's progenitor was a blue supergiant. JWST found its neutron star in 2024. |
  | O, WR, LBV | Black hole | Cores too heavy to stop at neutron-star density. WR stars are the collapsar and long gamma-ray-burst progenitors. |

**The Remnant tree.** About 15 nodes, bought with Remnant Mass:
- **Trunk (any remnant):**
  - Crab Nebula: Stardust ×2 per level.
  - Constellation Memory: relighting stars is cheaper.
  - Neutrino Burst: a strong income start to each run.
  - Enriched Gas: more seeds from each supernova.
  - Fallback Shell: keep a share of Stardust at a supernova.
- **Pulsar branch:** tiers open with the number of neutron-star remnants you own.
  - Lighthouse: wider and longer Resonance combo; the pulsar sets the beat.
  - Glitch: rare tappable spin-up events, a real pulsar phenomenon.
  - Spin-down Wind: s-process neutron sources ×.
  - Millisecond Clock: steering and PID bonuses.
  - Magnetorotational Jet: steadier and stronger floods.
- **Accretion branch:** tiers open with the number of black-hole remnants you own.
  - Accretion Disk: raw energy ×.
  - Collapsar Wind: bigger floods, sharper fission.
  - Event Horizon: Iron Wall photodisintegration losses reduced.
  - Jet Power: beam energy ×.
  - Gamma-ray Burst: one big tappable burst per run.
- **The idea:** neutron stars give a steady, controllable build; black holes give raw power with
  more risk. Mixing remnants across supernovae unlocks both trees. The Remnant tree is never
  reset in Phase 4.
- The constellation already has a perk called "Magnetar". The Pulsar branch avoids that name.

### 3. The Neutron Flood (the r-process)

- **The physics:**
  - Neutron densities reach 10²⁰–10²⁸ cm⁻³ for about a second.
  - Captures far outpace β decay, so the path runs **far to the right of the valley**, near the
    neutron drip line.
  - It stalls at the magic neutron numbers **N = 50, 82, 126**.
  - When the neutrons run out (**freeze-out**), everything β-decays back diagonally to stable
    nuclei. That leaves three peaks at **A ≈ 80, 130, 195**, just below the s-process peaks at
    88, 138 and 208. The game will show both sets on the abundance chart, the classic solar
    split.
- **The game:**
  - A 20-second event on the Chart, zoomed out to show the neutron-rich side up to about Z = 100.
  - A glowing front races out along the r-path and stalls visibly at the three waiting points.
  - The neutron-to-seed ratio R climbs as R = R_max·(1 − e^(−t/τ)).
  - The one control is a big **Freeze-out** button. When you press it decides how far the
    matter got.
  - If you never press it, the flood saturates and freezes by itself at the end.
- **Yields** (prototype, logistic shares, calibrated later):
  - Past N = 82: σ((R − 45)/8).
  - Past N = 126: σ((R − 110)/12).
  - Actinides: σ((R − 150)/15) × (1 − σ((R − 230)/20)). The second term is **fission**.
- **The two remnants play differently.** Prototype run of the model:

  | Freeze at | NS: R | NS: actinide yield | BH: R | BH: actinide yield (×1.5 mass) |
  |---|---|---|---|---|
  | 4 s | 105 | 0.05 | 209 | **1.09** |
  | 8 s | 158 | 0.62 | 285 | 0.09 (fission) |
  | 12 s | 186 | **0.83** | 314 | 0.02 |
  | 20 s (no tap) | 207 | 0.74 | 328 | 0.01 |

  - **Neutron stars are forgiving:** a wide plateau, and doing nothing still pays.
  - **Black holes pay most** but punish late timing.
  - Missing isn't wasted. Matter that fissions releases about 200 MeV per nucleus as a
    Stardust and energy bonus, and refills the second peak (fission recycling).
- **What the flood makes:**
  1. **Actinide parents** go into permanent stocks, using model production ratios:
     - ²³²Th : ²³⁸U ≈ 1.7, and ²³⁵U : ²³⁸U ≈ 1.4.
     - Plus the short-lived "extinct" parents ²³⁷Np, ²⁴⁴Pu and ²⁴⁷Cm (section 5).
  2. **r-only isotopes charted**, at +1% energy each, the same rule as Phase 3's cells. These are
     the nuclei the s-process cannot reach, because unstable neighbours shield them: ⁷⁰Zn, ⁷⁶Ge,
     ⁸²Se, ⁹⁶Zr, ¹⁰⁰Mo, ¹⁰⁴Ru, ¹¹⁰Pd, ¹¹⁶Cd, ¹²²Sn, ¹²⁴Sn, ¹²⁸Te, ¹³⁰Te, ¹³⁴Xe, ¹³⁶Xe, ¹⁴²Ce,
     ¹⁴⁸Nd, ¹⁵⁰Nd, ¹⁵⁴Sm, ¹⁶⁰Gd, ¹⁷⁰Er, ¹⁷⁶Yb, ¹⁸⁶W, ¹⁹²Os, ¹⁹⁸Pt and ²⁰⁴Hg. Light ones need
     only an early freeze, so every flood finds something.
  3. **Fission energy** if you overshot.
- **Automation:** the **Freeze-out Controller** is a Star Ladder rung at the third supernova
  (see below), a third PLC loop. It freezes at the best R for your current goal.

### 4. Decay chains and discoveries (Chart › Chains)

- **Th and U** are discovered by the first flood that makes enough of them.
- **The other six elements come from decay.** Each actinide parent heads a real decay series.
  On the Chart, α decay is drawn as two steps down and left, and β⁻ decay as one step up and
  left.

  | Series | Parent (half-life) | Passes through | Ends at |
  |---|---|---|---|
  | Thorium (4n) | ²³²Th (14 Gy) | ²²⁸Ra, ²²⁸Ac, ²²⁴Ra, ²²⁰Rn | ²⁰⁸Pb |
  | Neptunium (4n+1) | ²³⁷Np (2.1 My) | ²³³Pa, ²²⁵Ra, ²²⁵Ac, ²²¹Fr, ²¹⁷At | ²⁰⁹Bi |
  | Uranium (4n+2) | ²³⁸U (4.5 Gy) | ²³⁰Th, ²²⁶Ra, ²²²Rn, ²¹⁸At (0.02% branch) | ²⁰⁶Pb |
  | Actinium (4n+3) | ²³⁵U (0.70 Gy) | ²³¹Pa, ²²⁷Ac, ²²³Fr (1.38% branch), ²²³Ra | ²⁰⁷Pb |

  The neptunium series died out on Earth long ago. It is alive only in fresh r-process matter,
  and it ends exactly where Phase 3 ended, at bismuth-209.
- **Secular equilibrium.** A daughter settles at N_d = b · N_p · T_d / T_p: branching ratio,
  times the parent stock, times the ratio of half-lives. With real half-lives, the amount per
  parent atom is:

  | Element | Best source | Per parent atom |
  |---|---|---|
  | Pa | ²³¹Pa from ²³⁵U | 4.7 × 10⁻⁵ |
  | Ra | ²²⁶Ra from ²³⁸U | 3.6 × 10⁻⁷ |
  | Ac | ²²⁷Ac from ²³⁵U | 3.1 × 10⁻⁸ |
  | Rn | ²²²Rn from ²³⁸U | 2.3 × 10⁻¹² |
  | Fr | ²²¹Fr from ²³⁷Np, or ²²³Fr from ²³⁵U | 4.3 × 10⁻¹² (Np), 8.2 × 10⁻¹⁶ (U) |
  | At | ²¹⁷At from ²³⁷Np, or ²¹⁸At from ²³⁸U | 4.8 × 10⁻¹⁶ (Np), 2.1 × 10⁻²¹ (U) |

  - So the discovery order comes straight from the physics: **Th and U, then Pa, Ra, Ac, Rn,
    Fr, At.**
  - It ends on the true fact already in the codex: astatine is the rarest naturally occurring
    element.
  - History roughly agrees: U 1789, Th 1829, Ra 1898, Ac 1899, Rn 1900, Pa 1913/1917,
    Fr 1939 (Perey), At 1940 (Segrè), found in nature in 1943.
- **Ingrowth.**
  - A daughter doesn't appear instantly. It grows towards equilibrium on a compressed game
    clock: about 30 minutes for Pa, up to a few hours further down the chains.
  - So after a supernova the chain bars fill over the following runs, not in one jump.
  - The Radiochemistry research speeds this up.
- **Discovery bars** track the **highest equilibrium count reached**, so they never go backwards
  when U-235 is burned or Np decays. Real ratios set the order; the thresholds (atoms present)
  are tuned by the bot to hit the pacing table.
- **Decay heat:**
  - Every chain releases its full energy per parent decay: Th 42.6 MeV, ²³⁸U 51.7 MeV,
    ²³⁵U 46.4 MeV.
  - This is the game's **permanent** heat: 1 + k·log₁₀(1 + heat), never reset and never fading.
  - It complements the Hot Cell, which burns hot and fades. About half of Earth's internal heat
    comes from exactly these decays (geoneutrinos, KamLAND 2011).

### 5. Extinct radionuclides

- A flood also makes ²³⁷Np (2.1 My), ²⁴⁴Pu (80 My) and ²⁴⁷Cm (15.6 My). These are long dead
  on Earth, though live ²⁴⁴Pu has been found in deep-sea crust.
- In game they decay over a few hours. That makes a **window just after each supernova** when
  the neptunium series runs hot and Fr and At are thousands of times more plentiful.
- So the best time to watch the Chains, or to aim the next freeze-out at heavier yields, is
  right after a supernova. This is a timing layer that rewards attention without punishing
  idle play: the uranium routes are always there, just slower.

### 6. Fission: the Oklo Pile (Reactor, era "Actinides")

- **Unlock:** on discovering U, through the normal channel unlock (like the ²²Ne Burner on Zn).
- **Card:** ²³⁵U + n → two fragments + 2.4 n + 200 MeV.
  - It burns the permanent U-235 stock for a large energy channel.
  - Its spare neutrons feed the s-process budget.
  - Its fragments chart isotopes in the two fission humps (A ≈ 95 and 140).
- **The trade-off:** U-235 is also the parent of Pa, Ac and Fr. The card shows what burning does
  to those bars, and a **reserve** setting keeps a floor.
- **The codex story:**
  - Oklo in Gabon ran as a natural reactor about 2 billion years ago, when U-235 was 3.7% of
    uranium, enough to go critical with groundwater as moderator.
  - Paul Kuroda predicted it in 1956; it was found in 1972 from a tiny U-235 shortfall in ore.
  - Fresh r-process uranium is richer still.
- **Control Rods** (Star Ladder, second supernova):
  - k_eff becomes a live value. Above 1 the power climbs, and past a limit the pile scrams,
    like a quench.
  - Hold it with rod insertion or with the PID loop, the same UI as beam steering.
  - Delayed neutrons (0.65% for U-235) are why a real reactor can be controlled at all. They are
    in the guide.

## Star Ladder, Phase 4 rungs

These are counted in **supernovae**, because supernovae are the rhythm of this phase.

| Rung | Opens | Where |
|---|---|---|
| Po discovered | **Supernova** teaser: "A massive star at 1.44 M☉ can go Supernova" | Cosmos |
| Supernova 1 | **Remnants** (field and tree), **The Neutron Flood**, **Chart › Chains** | Cosmos, Chart |
| Supernova 2 | **Control Rods** (if U was found) and the **Radiochemistry** research branch | Reactor, Lab |
| Supernova 3 | **Freeze-out Controller**: auto-timed floods | Supernova |

## Scientists (join on discoveries, as before)

| Scientist | Joins on | Effect |
|---|---|---|
| Jocelyn Bell Burnell (pulsars, 1967) | First neutron-star remnant | Pulsar branch × |
| Karl Schwarzschild (1916 solution) | First black-hole remnant | Accretion branch × |
| Enrico Fermi | U | Oklo Pile and neutron economy |
| Marie Curie | Ra | Chain ingrowth and decay heat |
| Lise Meitner | Pa | Fission energy and fission recycling |
| Marguerite Perey | Fr | Rare-daughter bars |

Fermi thought in 1934 that he had made elements 93 and 94. Meitner and Frisch showed in 1939
that it was fission. Both cards can tell that story.

## How it fits the existing systems

- **Star pick:**
  - Becomes the key decision: the star you light decides whether this cycle can end in a
    supernova, and which remnant it leaves.
  - The star-pick modal gains a line: "Can go Supernova → neutron star / black hole".
- **Iron Wall:** reaching 1.44 M☉ is now the supernova trigger, so riding the Iron Wall to the
  limit finally has a big payoff.
- **s-process:**
  - Supernovae enrich the seed pool.
  - The Pulsar branch and the Oklo Pile add neutrons.
  - The abundance chart shows s and r peaks side by side.
- **Hot Cell:** unchanged. Chain heat is its permanent counterpart.
- **Steering and PID:** the Control Rods reuse the same PID card, giving a second process to
  tune.
- **Automation:**
  - The PLC auto-buy covers the Oklo card.
  - The Freeze-out Controller is the third control loop.
  - No auto-supernova in Phase 4; it stays a deliberate choice.
- **Guides:** four new animated explainers, in the same style as now:
  - Supernova and remnants: core bounce, and neutron star vs black hole by mass.
  - The r-process: the far-right path, the waiting points, and freeze-out back down the
    diagonals to the peaks.
  - Decay chains: α ↙, β ↖, secular equilibrium and ingrowth.
  - Fission and the Oklo Pile: chain reaction, k, and delayed neutrons.
- **Achievements:**
  - Lighthouse (first neutron star) and Event Horizon (first black hole).
  - Solar Pattern (all three r-peaks) and Cosmochronometer (Th and U together; ratios like this
    date old stars such as CS 31082-001).
  - Oklo, Secular Equilibrium, and Live Plutonium.
  - Rarest of All (At), and Fool's Gold Redeemed (Au's r-share charted).
- **Experiments:** none required. A later "SN 1987A" experiment fits: start as a blue
  supergiant and reach a supernova against the clock.
- **Offline:**
  - Chains, ingrowth and extinct decay are closed-form, so offline matches online exactly.
  - The flood only happens on a manual supernova, so it never runs offline.
- **Saves:** additive fields, migrated in, with the save version unchanged:
  - `supernovae`, `novaAt`, `remnantMass`, `remnants[]`, `rperks`, actinide stocks, chain
    peaks and `lastNova`.
- **Experiments sandbox:** no supernova inside an experiment, the same rule as Stellar Collapse.

## Pacing targets (bot hours)

| Milestone | Target |
|---|---|
| Po (end of Phase 3) | ≈ 205 h |
| First Supernova: **Th, U** | ≈ 215 h |
| Pa | ≈ 235 h |
| Ra | ≈ 255 h |
| Ac | ≈ 275 h |
| Rn | ≈ 295 h |
| Fr | ≈ 315 h |
| **At: Phase 4 complete** | **≈ 335–350 h** (about 5 weeks for a player) |

- About 8 supernovae, one every 15 h or so, with 2–3 collapses between them.
- The bot learns to:
  - pick a massive star when the core is close to the limit;
  - go supernova when Remnant Mass per hour peaks;
  - freeze at the best R;
  - buy Remnant perks;
  - run the Oklo Pile above its reserve.
- The campaign starts from the 199 h Bi save, as Phase 3's did from the 96 h save.

## Balance results (P4c)

The bot replayed Phase 3 from the 96 h save (Bi at 199.2 h, Po at 199.3 h, as before), then
played Phase 4 from the 199 h checkpoint (`tools/_camp4.ts`).

| Milestone | Target | Bot | Supernova era |
|---|---|---|---|
| First Supernova: **Th, U** | ≈ 215 h | 199.6 h | 1 |
| Pa | ≈ 235 h | 219.4 h | 2 |
| Ra | ≈ 255 h | 241.2 h | 3 |
| Ac | ≈ 275 h | 257.6 h | 3 |
| Rn | ≈ 295 h | 276.0 h | 4 |
| Fr | ≈ 315 h | 289.4 h | 5 |
| **At: Phase 4 complete** | **≈ 335–350 h** | **330.5 h** | 6 |

- **Supernovae** at 199.6, 219.0, 239.9, 261.1, 289.0 and 330.0 h. Each run of rebuild
  collapses (2–3 h each) brings the constellation back, then a massive star goes. The gaps are
  20, 21, 21, 28 and 41 h, so the cadence is slower than the ≈ 15 h planned and stretches as
  Remnant Mass per supernova grows more slowly than the total.
- **The first Supernova comes 20 minutes after Po**, not 10 h: the bot is already on a massive
  star whose iron core is at the limit when Po lands. A player in that position would press
  the button too, so this is left alone. Every later milestone keys off the supernova eras, so
  the table runs about 15 h ahead until At, which lands at the low end of its band. Phase 4
  takes about 131 bot hours, Po to At.
- **One discovery per supernova era** is what the tuning aims for. Fr and At come from each
  flood's fresh neptunium; Pa, Ra, Ac and Rn from the long-lived parents, which grow with each
  flood (and Ac from uranium-235, which the Oklo Pile burns above its reserve).

### What changed to get there

- **A daughter's bar counts only once the element before it is found.** Without this, Fr and
  At filled from the first floods and then arrived with Ac and Rn in a single minute (the first
  campaign found all four at 310.7 h). The Chains view shows the waiting bar as
  "Counts once Rn is found". Marguerite Perey found francium while purifying actinium, which is
  the in-game reason.
- **Neptunium's game clock halves:** `HOURS_PER_MY` 1.4 → 0.5, so ²³⁷Np halves in about an
  hour (²⁴⁷Cm in 8 h, ²⁴⁴Pu in 40 h). Before, ×13 assays late in a long run on
  10-hour-old neptunium matched a fresh flood, so At could not be told apart from Fr's flood.
  Now Fr and At measure the size of each flood.
- **Thresholds:** Pa 2e15 → 1.4e15, Ra 3e13 → 1.5e13, Rn 7e8 → 7.5e8 (Ac 6e12, Fr 5e7,
  At 1e4 unchanged).
- **Radiochemistry research costs ÷10** (Ion Exchange 2e8 … Isotope Separator 8e10 Data).
  Research resets at every collapse and post-supernova runs are short, so at the old prices
  the ×6 assay only arrived around 310 h and pushed every bar over at once. Now it is there
  in any 4–5 h run from about the third supernova.
- **Marguerite Perey:** chain bars ×(1 + 0.1·level), was 0.5·level. She joins at Fr with a
  dozen cheap levels, so the old ×7.5 handed over At at once.
- **Bot fixes** (`tools/bot.ts`), none of which change Phases 1–3:
  - spends Stardust and Remnant Mass whenever it re-plans after a supernova (fission pays
    Stardust mid-run, and from the third supernova the Freeze-out Controller freezes the flood
    inside the game step);
  - judges a collapse against Stardust earned since the last supernova, not lifetime Stardust,
    which had stalled it on one 84-hour run;
  - holds a run for the supernova only once the core is past 80% of the Chandrasekhar limit;
  - past Po, re-plans every 60 s instead of 12 s, which keeps a 165 h campaign to about an hour.
- **Offline equals online, exactly:** with neptunium this short-lived, a 10-minute catch-up
  step drifted 5% from live play. Each step now integrates ingrowth against the decaying
  parents in closed form, and the test holds every daughter to 0.05%.
- **Speed:** counting the Chart's charted cells no longer builds arrays inside every
  `computeMods` (about a third of the sim's time late in the game).
- `tools/_fit4.ts` refits the six thresholds from the per-minute bar samples a campaign
  writes (`bars.csv`).

## Build order

1. **P4a sim:**
   - Data: `data/actinides.ts` (the four series with real half-lives, branches and Q) and
     `data/remnants.ts` (the tree).
   - `core/supernova.ts`: gate, reset, Remnant Mass, remnant by star.
   - `core/rprocess.ts`: flood model, yields, r-only cells, fission.
   - `core/chains.ts`: equilibrium, ingrowth, extinct decay, heat, discovery bars.
   - Oklo channel, ladder rungs counted in supernovae, migration.
   - Unit tests:
     - Reset keeps and drops exactly the right fields.
     - Equilibrium ratios match half-life ratios.
     - Discovery order is Th, U, Pa, Ra, Ac, Rn, Fr, At.
     - Offline equals online.
     - The flood is monotonic up to the fission turn.
2. **P4b UI:**
   - Supernova button, confirm, and cinematic (Pixi).
   - The Neutron Flood screen on the Chart.
   - Cosmos › Remnants (field and tree).
   - Chart › Chains (animated cascades, equilibrium bars, heat).
   - Oklo card and Control Rods.
   - The four guides, scientists and achievements.
3. **P4c balance:**
   - Bot campaign from the Bi save to At.
   - Tune SN_BASE, the Remnant Mass exponent, flood yields, daughter thresholds and ingrowth
     times to the pacing table.
   - Tests, S24 screenshots, commit and push.

## Open decisions for Josh

1. **Does a Supernova wipe the constellation?**
   - **Recommended: yes**, with Constellation Memory and Crab Nebula perks so it comes back in
     about 3 collapses. A full layer-2 reset is what makes Remnant Mass feel powerful.
   - Softer alternatives: keep lit stars but reset Stardust only; or refund 50% of the
     Stardust spent.
2. **Remnant by star class (recommended) or a free choice in a menu?**
   - Star class is truer to the physics and gives the star pick real weight.
   - A menu is simpler to understand.
3. **Neutron Flood: interactive (recommended) or automatic from the start?**
   - Recommended: interactive, but doing nothing still pays well with a neutron star, and
     automation arrives at the third supernova.
4. **The Oklo trade-off:** burning U-235 slows Pa, Ac and Fr.
   - Recommended: keep it, with a reserve slider.
   - Or make the Pile burn only U-235 above what the chains need.
5. **Phase end:** finish on At at about 5 weeks as above. Or stretch to Np and Pu now, which
   would move Phase 5's start.

## Hooks for Phase 5 (Kilonova and superheavies)

- **Remnant Field:** two neutron stars in it can spiral in and merge. That is the Kilonova,
  layer 3, with Gravitational Waves as the currency. GW170817 becomes the codex anchor and
  confirms the r-process site.
- **Np → Fm by neutron irradiation:** first in reactors, then in the debris of a thermonuclear
  test (Ivy Mike made Es and Fm in 1952), up to the **fermium gap**.
- **The collider returns to the centre for Z > 100:**
  - Cold fusion: Pb and Bi targets with Ni and Zn beams.
  - Hot fusion: ⁴⁸Ca beams on actinide targets, using the Cf, Bk and Am this phase's stocks
    lead to.
  - The decay-chain detector minigame confirms each superheavy.
