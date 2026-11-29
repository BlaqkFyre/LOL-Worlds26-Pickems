# Plan: fights that follow up on dead defenders (v57 candidate)

29 Nov 2026 AEST. Status: **built as v57 (29 Nov; Luke: "Yes, build it"), not committed; results at the end.** Follows `tower-window-plan.md` (m33–m35: real sieges finish
while defenders are still dead from earlier kills; the sim's don't). Luke: "Explore and resolve this issue", then "Cont".

## What the data shows (m36)

Real: `m36_fight_starts.py` (gol.gg timelines, 640 games, run record `20261128T225303Z`; `research/model/memory/m36_fight_starts.json`).
Sim: `m36_fight_starts_sim.js` (v56, 72 Worlds drafts × 50 seeds; `m36_fight_starts_sim.json`). Same reading: 10 s slices from minute 14,
at least 20 s after the last kill (so a kill starts a new fight); "dead edge" = how many more players one side has dead at the slice start;
base state = the ahead side's structures left to the enemy Nexus.

| Dead edge, ahead side's base state | Real: slices | Real: fight starts per 10 s | Sim: per 10 s | Real: ahead side wins | Sim: wins |
|---|---|---|---|---|---|
| 0, no lane open | 43,124 | 7.8% | 7.7% | – | – |
| 0, 0–1 left | 493 | 17.4% | 9.8% | – | – |
| 1, no lane open | 6,150 | 12.8% | 8.5% | 75% | 53% |
| 1, 2 left | 468 | 15.2% | 6.7% | 84% | 68% |
| 1, 0–1 left | 64 | 42.2% | 8.5% | 85% | 73% |
| 2, 2 left | 139 | 29.5% | 6.6% | 92% | 74% |
| 2, 0–1 left | 52 | 61.5% | 7.1% | 83% | 78% |
| 3+, 2 left | 187 | 42.3% | 4.8% | 86% | 71% |
| 3+, 0–1 left | 71 | 45.1% | 5.9% | 85% | 74% |
| 3+, no lane open | 632 | 4.3% | 6.8% | 96% | 73% |

(Every cell is in the json files; Worlds alone, 94 games, has the same shape on smaller counts: edge 1 at 0–1 left 6 of 9 slices, edge
2–3+ at 2 left 33%.)

- **Real teams start a fight 3–9x as often while defenders are dead at an open base;** the sim's rate is flat or lower. With no lane open,
  real fights don't follow up much (edge 3+: 4.3%; the winners take objectives instead), so this is about sieges, not every dead edge.
- **The side with more alive wins real fights 75–96%; the sim 53–78%.** Kill credit v2's alive steps act kill by kill, but the fight's
  side is drawn from a lead / v1 logit plus noise (`sim-engine.js:368–369`) that has no alive term.
- **Why the sim can't do this today** (checked, `js/sim-engine.js:339–354`): the fight count is one Poisson draw per minute from phase,
  lead, monster / buff up, pace, a fight last minute and kills in the last 2 min; each fight's start second is uniform in 0–55 s. Nothing
  reads players dead or structures left.

## Worked example (game 2, T1 v TES, seed 3187772510790416, v56 trace in `m28_sim_trace.json`)

- 41:47: blue (T1) takes a nexus tower inside a window with red at 3 alive, the last red player back in 56 s. Blue's structures left: 1.
- The window then resets. At 41:47 red has 2 players dead (the last back by 42:43; when the first is back is not in the trace) and blue an open base with 0–1 left: real games start a fight in
  that state 42–62% of 10 s slices (edge 1–2, 0–1 left; up to about 5 slices before red is back); the sim's rate is 7–9% a slice, and no fight starts.
- Red is back by 42:43; blue's next base take is an inhibitor at 42:56 with all 10 alive, and the game runs to 54:36 with 12 more base
  structures traded.
- **With this model:** in each of those ~5 slices the follow-up chance is read from the state (edge 2, 0–1 left), so a follow-up fight
  usually starts while red is 3v5; blue then wins it most of the time (real 83–92% in that state), and the window that follows reads
  1–2 red alive, where the window model takes the Nexus far more often. Not checked: the exact seconds (the draws change).

## The model (proposed)

**A follow-up fight hazard, read every 10 s outside fights, on top of today's per-minute fight count.**
- **Rows (real):** the m36 slices (10 s, at least 20 s after the last kill). **Outcome:** a fight starts in the slice.
- **Form:** logistic with an offset = the 10 s rate today's per-minute count gives in that minute (so the existing fights are kept and the
  new terms fit only what the count misses). Terms: dead edge (1, 2, 3+), the ahead side's structures left (none / 3 / 2 / 0–1), their
  products, seconds until the ahead side's enemies are all back, minute bands, lead. Ridge by 5-fold CV by game on training games.
  Fitted, nothing hand-set; the dead-edge-0 rows pin the offset (real 7.8% v sim 7.7% already agree there).
- **Fight side:** test whether the fight-side logit needs the alive edge (real ahead side 75–96% v sim 53–78%): fit on real fights with
  a dead edge, the same terms as today's plus the edge, held-out check. Kept only if it helps on held-out games (Luke's rule: test first).
- **Count refit:** the per-minute count was fitted on every fight, including these follow-ups; it is refitted without the fights the new
  hazard covers (as m21 did for windows), with a port check against the app's table first.
- **Engine:** `fight_follow: "v1"`, on by default; "off" replays v56. The fight body (`sim-engine.js:356–452`, the loop over this minute's fights through the window call) moves into a function so a
  follow-up fight runs the same code (sizes, kill credit, respawns, the window after it). After each minute's fights and windows, 10 s
  slices from 20 s after the last kill to the minute's end draw follow-ups. Needs care: a change of code order inside the minute (the
  replay check with "off" catches any slip).

## Research test of F1 and F2 (29 Nov; Luke: "Research test f1 f2")

`m37_fight_follow.py` (research copy; run record `20261129T025706Z`, 632 s; `research/model/memory/m37_fight_follow.json`). The first run
(`20261129T024544Z`) failed in the F2 part (a boolean subtraction in the dummy coding), wrote nothing, and was fixed and rerun. Slices:
35,477 train / 13,890 from 1 Sep / 8,993 Worlds; fights from minute 14: 3,149 / 1,120 / 671. Ridge by 5-fold CV by game on training games.

**F1 (held-out log loss per 10 s slice, lower is better):**

| | From 1 Sep | Worlds |
|---|---|---|
| Edge 1+ slices: A (hazard fit on edge 1+ slices) | **0.2921** | **0.2781** |
| Edge 1+ slices: B (one hazard on every slice) | 0.3033 | 0.2869 |
| Edge 1+ slices: today's count inputs only (fit on edge 1+ / on all) | 0.3549 / 0.3871 | 0.3421 / 0.3617 |
| Edge 0 slices: B / today's count inputs | 0.2660 / 0.2675 | 0.2582 / 0.2607 |

- **A wins where it matters** (edge 1+ slices, both held-out sets), and both beat today's inputs by a wide margin. B adds very little on
  edge-0 slices (0.0015–0.0025), where today's count already matches real (m36). **F1 → A** (as recommended).
- Strongest new input (B's fit): seconds until the trailing side is all back, +0.90 per 10 s. With open bases the cells move the right way
  (held out from 1 Sep, real | B fitted: edge 1 at 0–1 left 30% | 40%, edge 2 at 2 left 28% | 24%, edge 3+ at 2 left 50% | 27%; small cells).

**F2 (fight side, held-out log loss over decided fights from minute 14):**

| | From 1 Sep | Worlds |
|---|---|---|
| Today's terms (lead, v1, Baron, Elder) | 0.6009 | 0.5901 |
| + dead edge (1 / 2 / 3+) | **0.5979** | **0.5837** |
| + edge x base open | 0.5979 | 0.5837 |
| Fights with a dead edge, ahead side wins: real / today's / + edge | 72.6% / 62.7% / 70.9% | 77.9% / 65.7% / 72.8% |

- **The dead edge helps on both held-out sets; base open adds nothing beyond it. F2 → add the edge** (coefficients: edge 1 +0.26, 2 +0.92,
  3+ +0.84 log-odds). **Not checked:** how it combines with kill credit v2's alive steps, which already act kill by kill in the sim (the
  sim's ahead side wins 53–78%, m36); the engine test must show whether both together overshoot.

## Engine-copy test (29 Nov; Luke: "Yes, test in a copy")

`m38_fight_follow_test.js` (engine copy in page memory; both settings off = app v56 on 60 of 60 games; 72 Worlds drafts × 50 seeds;
m37's research-copy coefficients; `research/model/memory/m38_fight_follow_test.json`). F1 option A: every 10 s slice from minute 14, 20 s
after the last kill, with a dead edge, the m37 hazard draws a follow-up fight run by the engine's own fight code; today's fights that start
in such a slice are dropped (the count is not refitted yet). F2: the m37 dead-edge terms added to each kill's side log-odds. A first run
had a test-copy bug (slices before a later fight in the same minute were skipped); the bar below was stated before the corrected run.
**Promising bar:** 45+ min falls 3+ points and the median falls, 0 rule breaks, blue win within 2 points.

| Measure | v56 | A | A + F2 | Real (from 1 Sep / Worlds) |
|---|---|---|---|---|
| Length median | 37.9 min | 36.3 | 36.2 | 31.8 / 33.1 |
| 45+ min | 22.9% | **18.3%** | **17.7%** | 3.3% / 4.3% |
| 50+ min | 13.0% | 8.3% | 7.9% | – |
| Kills / blue win | 31.2 / 58.1% | 31.1 / 58.4% | 30.8 / 58.5% | 26.3 / 56.9% (Worlds) |
| Won fights with the base open a game | 2.75 | 2.61 | 2.57 | 1.21 (all real) |
| Loser opens a lane back | 10.8% | 8.6% | 8.4% | 2.6% / 3.2% |
| Winner's first T3 to the Nexus, median | 399 s | 319 s | 308 s | 62 / 61 s |
| Fight starts per 10 s, edge 2 at 0–1 left | 7.1% | 16.6% | 17.2% | 61.5% (all real) |
| Fight starts per 10 s, edge 1 at 0–1 left | 8.5% | 19.9% | 19.6% | 42.2% |
| Ahead side wins, edge 3+ at 0–1 left | 74% | 83% | 93% | 85% |
| Rule breaks | 0 | 0 | 0 | – |

- **Both pass the bar** (A −4.6 points, A + F2 −5.2), with kills and blue win unchanged. The most length the base work has bought so far.
- **Still short of real:** follow-up fights at an open base now start 2–2.5x as often, but at a third of the real rate in the biggest cells.
  The hazard was fitted on real states; the sim's states in those slices differ (not measured which input; seconds until the trailing
  side is back carries the most weight). The Nexus share of open-base won fights barely moves (0 left 75% → 76%).
- **F2 overshoots at large edges** (edge 3+ at 0–1 left: 93% v real 85%; edge 3+ at 2 left 84% v 86%; edge 1 no lane 58% v 75% still
  under). It adds 0.6 points of 45+ on top of A. Kill credit v2's alive steps and the fight-level edge do overlap, as feared.
- Game 2 (seed 3187772510790416): blue wins 42:16 in both (v56: red at 54:36). One game.

## v57 build plan: follow-up fights (A) + fight side (F2) (Luke, 29 Nov: "Plan A + F2")

**Not started; waits for Luke's OK.** One setting, `fight_follow: "v1"`, on by default (Luke: new versions ship on); `"off"` replays v56
exactly (and with the older settings off, v55 / v54 as before).

### Files and what changes

| File | Change |
|---|---|
| `research/memory/m39_fight_follow_app.py` (new) | Three fits, research and app copies, written as one block `SIM_TABLES.follow` by `--write-app` (between markers, nothing else touched): **(1) hazard** A, m37's form, refitted on the app copy (games before 10 Nov); **(2) count refit**: m12's per-minute `count_early` (its panel and fit, minute terms 0–4) with the fights the hazard now covers (start in a slice from minute 14, 20 s after the last kill, with a dead edge) taken out of the count; port check first: with nothing taken out it must give `SIM_TABLES.timing.count_early` to 4 dp; **(3) kill side**: m9's kill model ("steps" form: lead, v1, Baron, Elder, players alive at each kill −3..+3) refitted **together with** a fight-level dead edge at the fight's first kill (1 / 2 / 3+, signed), so the two share the effect instead of stacking (the test's F2 stacked m37's fight-level terms on top of m9's steps and overshot at big edges); port check: without the new term it must give `SIM_TABLES.credit` `ks` exactly |
| `js/sim-tables.js` | `SIM_TABLES.follow = {hazard, count_early, ks}` (written by the script, never by hand) |
| `js/sim-engine.js` | As the tested copy (m38), under `FF = fight_follow v1 && SIM_TABLES.follow`: deaths logged with their start time (`DI`); the minute's fight loop runs on after today's fights to draw follow-ups slice by slice (`fuNext`), and today's fights that start in a covered slice are dropped; the count reads `follow.count_early`; each kill's side reads `follow.ks`, with the fight-level edge at the fight's start. Off path: the v56 code and the same random draws |
| `index.html` | `?v=56` → `?v=57` on all 12 tags |
| `research/memory/m40_app_check.js` (new) | The checks below, pasted into a served tab |
| Docs | CLAUDE.md code map (sim line, `sim-tables.js` row), SESSION_NOTES, memory README, this plan |

`core.js` and `tournament.js` are not changed: the game record `pack()` stores keeps its shape (a game just has more fights in it).

### Worked example (game 2, T1 v TES, seed 3187772510790416) through each file

- **m39:** real slices like the one after blue's 41:47 nexus tower (red 2 dead more, blue at 0–1 left, last red back in 56 s) are rows
  of the hazard (real: a fight starts in 62% of such slices); a real fight that starts there leaves the count and becomes a hazard
  outcome; the kills of that fight are rows of the joint kill model with the fight-level edge "blue +2".
- **sim-tables.js:** the hazard's `edge 2`, `base 0-1 left`, `edge x 0-1 left`, `edge count x 0-1 left` and `per_10s_until_trailing_all_back`
  terms carry this state.
- **sim-engine.js:** minute 41 (t0 2460): today's fights and blue's window run first (window to 41:47); then `fuNext` reads each slice
  from 20 s after the last kill (≈ 2490, 2500, 2510), finds red 2 dead and blue at 0–1 left, and draws a follow-up from the hazard. In the
  test copy this game changed from red winning at 54:36 to blue at 42:16; **not checked:** which slice fired.
- **index.html:** v57. **Readers:** the result screen, series and tournament read the same record.

### Checks before reporting done (m40)

- Replay: `fight_follow: "off"` = v56's engine (fingerprint over 72 drafts × 20 seeds, default and alt); with the older settings off, the
  v55 / v54 fingerprints as before.
- Rule breaks 0 (m27's counts). Shape v57 v v56 v real (length, 45+ / 50+, kills, blue win, base takes, loser opens back, open lanes,
  m36's fight-start cells and ahead-side win shares, Nexus share by structures left). Game 2 re-traced (which slice fired).
- Held-out (research copy) for each m39 fit: hazard as m37; count deviance on the kept minutes v today's; kill model log loss per kill
  and the ahead side's fight win share, real v replayed, v m9's model.
- Page: a full AI Worlds sim run and a played Champ Select series with its export, desktop and 375 px, console clean. Cleanup as usual.

### Decision for Luke

- **F2 form:** fit the fight-level edge **together with** kill credit's per-kill alive steps (my pick: one fit, no stacking; the tested
  stacking overshot, edge 3+ at 0–1 left 93% v real 85%), or keep m37's fight-level terms on top as tested.

## Steps (each stops for Luke's OK)

1. **Fit** (`m37_fight_follow.py`): the hazard and the fight-side test, research copy (held out from 1 Sep, Worlds, walk-forward), app
   copy block; count refit and its port check. Pass: beats the offset alone on both held-out sets; no-sim cell rates near real.
2. **Engine copy test** (`m38_*.js`, page memory only): the m36 cells, open-base fights a game, Nexus share by structures left, length,
   45+ / 50+, kills, blue win, 0 rule breaks; "off" = v56. Promising rule set before the test.
3. **Build v57** on OK, with the full checks (replay, rule breaks, shape, page at desktop and 375 px, a played series and its export).

## Decisions for Luke

- **F1. Scope:** a follow-up hazard on top of today's count (my pick: smallest change, the edge-0 rate already matches), or rebuild the
  whole fight start on 10 s slices.
- **F2. Fight side:** test the alive-edge term in the fight-side draw in step 1 (my pick), or leave the fight side alone for now.
- **F3. The two shelved candidates** (state-based base starts, m29; towers in windows, m31): retest each on top of this once it works,
  or drop them. Towers in windows fixed outside base takes and open-lane times, so I'd retest it.

## v57 built (29 Nov; Luke: "Yes, build it")

- **m39** (`m39_fight_follow_app.py`, run record `20261129T033617Z`, 926 s): port checks exact (count_early and kill_side, largest
  difference 0). Count refit (research copy) held out: 0.6427 v 0.6536 from 1 Sep, 0.6312 v 0.6472 Worlds. Kill side with the fight's dead
  edge, fitted together with the alive steps: the edge terms come out near zero (app copy +0.01 / −0.15 / −0.26 for 1 / 2 / 3+) and held-out
  log loss per kill barely moves (0.62215 → 0.62219 from 1 Sep, 0.62285 → 0.62263 Worlds): **the per-kill alive steps already carry it, so
  F2 adds almost nothing**. App hazard: 9,419 edge slices, 1,232 fights, ridge 0.3.
- **Change from the plan (found in the check):** the first build used m39's count refit. With the engine also dropping today's fights in
  covered slices, covered fights were removed twice: no-edge slices with no lane open 6.5% v real 7.8%, 45+ min 26.2% (v56 22.9%). The app
  keeps today's count (`timing.count_early`) and the drop, as in the m38 test; the refit stays in m39's results only.
- **m40** (`m40_app_check.js`, `m40_app_check.json`, 72 Worlds drafts × 50 seeds): replay exact (off = v56 49dfd519 / 2b334624; with
  structure_rules off = v55 f86fb56 / f19b0453; with fight_window off too = v54 cb7225e9 / c993b12b); the alt cal has no opening v2, so
  follow-up fights stay off there. 0 rule breaks.

| Measure | v56 | v57 | Real (from 1 Sep / Worlds) |
|---|---|---|---|
| Length median | 37.9 min | 36.2 | 31.8 / 33.1 |
| 45+ / 50+ min | 22.9% / 13.0% | 17.5% / 7.9% | 3.3% / 4.3%; 0% Worlds 50+ |
| Kills / blue win | 31.2 / 58.1% | 31.1 / 58.7% | 26.3 / 56.9% (Worlds) |
| Loser opens a lane back | 10.8% | 8.1% | 2.6% / 3.2% |
| Winner's first T3 to the Nexus, median | 399 s | 320 s | 62 / 61 s |
| Fight starts per 10 s: no edge, no lane open | 7.7% | 7.85% | 7.8% |
| ... edge 1 at 0–1 left / edge 2 at 0–1 left | 8.5% / 7.1% | 20.3% / 16.7% | 42% / 62% |

- Game 2 (seed 3187772510790416): a follow-up fight at 42:02, then blue takes the Nexus at 42:16 (v56: red at 54:36).
- Page: a full AI Worlds sim run (80 games, champion screen) and a played Champ Select Bo1 (AI drafted the other side; my side drafted
  by the app's top recommendation) with its series export (6,122 characters, play-by-play, MVP, no NaN / undefined), desktop and 375 px
  (no sideways scroll), console clean. Cleanup: test run cleared (localhost storage back to the Data Dragon cache only), viewport reset,
  server stopped, tab closed, `.claude/launch.json` deleted. The test browser served a cached v57 engine once; refreshed before the checks.
- **Still open:** follow-up fights at an open base are a third of real's rate; length is still well above real.

## Why follow-ups seemed to fire at a third of the real rate (m41, 29 Nov; Luke: "Main sim first")

Real: `m41_follow_inputs.py` (app copy, run record `20261129T043344Z`; `m41_follow_inputs.json`). Sim: `m41_follow_inputs_sim.js` (v57 copy
recording every slice the follow-up draw reads; = app engine on 60 of 60; `m41_follow_inputs_sim.json`).

| Cell (dead edge, ahead side's base) | Real: slices a game | Real: rate | Hazard on real slices | Sim: slices a game | Sim: fired | Hazard on sim slices |
|---|---|---|---|---|---|---|
| edge 1, 0–1 left | 0.10 | 42% | 46% | 0.62 | 38% | 39% |
| edge 1, 2 left | 0.73 | 15% | 24% | 1.04 | 24% | 23% |
| edge 2, 2 left | 0.22 | 30% | 23% | 0.29 | 22% | 21% |
| edge 2, 0–1 left | 0.08 | 62% | 49% | 0.25 | 39% | 40% |
| edge 3+, 2 left | 0.29 | 42% | 26% | 0.18 | 23% | 20% |
| edge 3+, 0–1 left | 0.11 | 45% | 50% | 0.22 | 38% | 41% |

- **The engine fires as fitted:** in every cell the sim's fired rate matches the hazard's chance on the slices it reads.
- **m40's "17% v 62%" was mostly a reading effect:** 12% of the slices the play-by-play counts are never read by the engine, mostly
  because a window or push has already set the winner with the Nexus scheduled up to a couple of minutes later (nothing happens in those
  slices), and some because the play-by-play floors kill seconds. The base state the engine reads matches the play-by-play on 97% of slices.
- **What is really off:**
  1. **The sim sits in these states far longer:** edge 1 at 0–1 left 0.62 slices a game v real 0.10, edge 2 at 0–1 left 0.25 v 0.08.
     Real games end within a few slices of reaching them; the sim's follow-ups fire, but the windows after them don't finish.
  2. **The hazard is a little lower on sim states** at 0–1 left (39–41% v 46–50% on real slices): the sim reaches them later (minute
     35–38 v 31–32) with fewer monsters up.
  3. Small real cells (52–187 slices) make the real rates noisy; the hazard smooths them.
- **Next:** the finishing gap is the window at an open base (step-0 take chance 81% fitted v 93–100% real, m35) — a sub-model for
  exposed-base windows, fitted on 0–1-left won fights and shrunk toward the pooled model, tested in an engine copy. And m40-style checks
  should drop slices after the winner is set.
