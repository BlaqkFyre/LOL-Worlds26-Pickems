# Plan: lane towers (T1–T3) as options in the fight window (v57 candidate)

29 Nov 2026 AEST. Luke: "Plan t1-3 idea and build if looks promising as I am afk". **Status: fitted and tested; not promising by the
rule set before the test, so not built (results at the end).** Follows `base-state-plan.md`: the state-based start
model did not shorten games (m30), because the sim sits with base targets open outside fights for 2.3x as many 10 s slices as real games.

## Why

- Real lane towers fall mostly inside won-fight windows: T3s 1.3 a game in windows v 0.33–0.40 starting outside pushes (m28, real reading).
- The v56 window model has no tower option (`FW.options`: dragon, elder, baron, herald, grub, inhib, nxt, nexus). Towers come only from
  the per-minute segment draws (`segment_push_fight`), fitted on every minute, so a won fight doesn't push a lane on through its towers.
- Worked example (game 2, T1 v TES, v56): blue's T3 MID at 36:24 fell from a segment draw inside a window (alive 4 v 3); the window
  itself took only the top inhibitor (37:52) and a nexus tower later. With towers as options, the window decides tower or not from the
  same state as every other take (players alive, death timers, step, lead, buffs, what is up), at real take times.

## Changes (all fitted; nothing hand-set)

1. **Two new window options**, `outer` (a T1 or T2 standing in some lane) and `T3` (a lane whose T1 and T2 are down, T3 standing). m21's
   window rows are rebuilt with these options (`m31_tower_window.py`); stage 1 (take or reset) and stage 2 (which) are refitted on the
   same won fights, and take times by option and players alive come from the real steps. Window spans and window minutes are unchanged
   (m21 already chained towers into the window; it just didn't let the model choose them).
2. **Segment draws skip the winner's window minutes** (as the base push does since v55), and the segment table and push sizes are
   refitted without those team-minutes (port check: with nothing left out, the refit reproduces `segment_push_fight` in js/sim-tables.js).
3. **Outside chains unchanged:** they keep v56's tables (window terms + outside shifts, no tower option). Base push and monster tables
   stay m26's: window minutes are unchanged, so their refits still hold.
4. **Engine** (setting `tower_window: "v1"`, on by default; "off" replays v56): `fwAvail` adds the two options; `fwTake` drops the
   lane's next tower (its remaining segments with their gold, then the tower); the lane is uniform among those eligible (not fitted:
   the timelines don't place fights by lane). Tables under `SIM_TABLES.window.towers`.

## Promising (decided before the test)

In an engine copy (72 Worlds drafts × 50 seeds, as m30) against v56: 45+ min falls by at least 3 points **and** the median length
falls, with 0 rule breaks and blue win within 2 points. If so, build v57 and run the full checks; if not, stop and report.

## Results (29 Nov): fit good, test not promising by the rule, so not built

**Fit** (`m31_tower_window.py`, run record `20261128T204900Z`, 878 s; `research/model/memory/m31_tower_window.json`): port check exact
(27 of 27 `segment_push_fight` terms); window team-minutes identical to m21's (both copies). Train steps now include 1,345 outer and 525
T3 takes. Held-out window log loss, fit | base share: stage 1 0.463 | 0.689 (from 1 Sep), 0.458 | 0.689 (Worlds); stage 2 0.518 | 0.762,
0.511 | 0.764. Segments without window minutes (26,196 of 125,029 team-minutes left out): held-out 0.3373 v 0.3388 (from 1 Sep), 0.3345 v
0.3357 (Worlds), this refit v the all-minutes table. Notable stage 1 terms: own alive +0.45, enemy alive −0.41, seconds until all back
+0.48 per 10 s.

**Test** (`m32_tower_window_test.js`, engine copy in page memory, "off" = app v56 on 60 of 60 games, 72 × 50;
`research/model/memory/m32_tower_window_test.json`):

| Measure | v56 | Towers in windows | Real (from 1 Sep / Worlds) |
|---|---|---|---|
| Length median | 37.9 min | 37.4 | 31.8 / 33.1 |
| 45+ min | 22.9% | 21.6% | 3.3% / 4.3% |
| 50+ min | 13.0% | 11.7% | – |
| Base takes outside windows a game | 2.49 | **1.07** | 1.01 / 0.78 |
| Outside pushes started a game | 1.64 | 0.75 | 0.53 / 0.43 |
| Open lane: T3 to next base take, median | 60 s | **14 s** | not measured |
| Open lane left 3+ min | 22% | 14% | not measured |
| Winner's first T3 to the Nexus, median | 399 s | 336 s | 62 / 61 s |
| Loser opens a lane back | 10.8% | 11.8% | 2.6% / 3.2% |
| Kills / blue win | 31.2 / 58.1% | 30.9 / 56.9% | 26.3 / 56.9% (Worlds) |

- **Not promising by the rule set beforehand:** 45+ min fell 1.3 points (needed 3). 0 rule breaks, blue win within 2 points.
- **What it does fix:** base takes outside windows now match real (1.07 v 0.78–1.01), and open lanes get hit far sooner (median 14 s
  after the T3 v 60 s). So "open bases left open for ages" is mostly fixed; length is not.
- **What still keeps games long:** the winner's first T3 to the Nexus is still 336 s (real 61–62), and the loser opens a lane back more
  often (11.8% v 3%). Games don't end in the push that opens the base: the open base survives windows and the game goes on. Next thing
  to measure: per won fight with the base open, real v sim share that ends in the Nexus, by structures left and players alive (m21's
  replay had it low with 1–2 left: 64–78% v 82–100%).
- Game 2 (seed 3187772510790416) ends 33:54 with one clean push (v56 54:36): one game, not a trend.

## Why open bases don't end games (m33, 29 Nov; Luke: "Yes, measure it")

Real: `m33_open_base_fights.py` (run record `20261128T210437Z`; `m33_open_base_fights.json`; m21's won fights, censored left out, 640
games). Sim: `m33_open_base_sim.js` (v56 and the towers copy, tagged with why each window stopped; tagged v56 = app engine on 60 of 60;
`m33_open_base_sim.json`). Same reading: structures left at the fight's start, alive edge at its last kill, the window's takes.

| Won fight, base open | Real (all 640 games) | v56 | Towers copy |
|---|---|---|---|
| Such fights a game | 1.21 | 2.75 | 2.62 |
| Nexus, 0 left | 95% (96) | 75% (935) | 75% |
| Nexus, 1 left | 85% (110) | 48% (1,664) | 46% |
| Nexus, 2 left | 56% (383) | 32% (4,006) | 30% |
| Nexus, 3 left | 30% (184) | 17% (3,288) | 19% |
| 0 left, ahead 3+ / 1–2 | 99% / 85% | 83% / 70% | 87% / 67% |
| 1 left, ahead 3+ / 1–2 | 95% / 58% | 73% / 33% | 69% / 31% |
| 2 left, ahead 3+ / 1–2 | 86% / 12% | 64% / 15% | 60% / 13% |
| 3 left, ahead 3+ / 1–2 | 51% / 11% | 45% / 4% | 49% / 5% |
| 2 left: share of fights won by only 1–2 | 39% | 60% | 58% |

Worlds alone (94 games) has the same shape (0 left 100% of 13, 1 left 94% of 17, 2 left 58% of 52, 3 left 22% of 27).

- **The sim's windows finish far less often in the same state**, most of all with 0–1 left and 3+ up (0 left 83% v 99%; 1 left 73% v 95%).
- **Why they stop (v56):** the window model drawing "reset", not the rules or respawns (losers back under 2%, rule blocks 2–6%).
  With 0 left, 20% of windows reset, 70% of those at step 0 (straight after the fight).
- **The sim reaches these fights 2.3x as often, and more of them are narrow** (won by 1–2 players: 60% v 39% at 2 left).
- m21's own no-sim replay of real fights gave 86–92% for 0 left with 3+ up, so the fitted model is closer to real on real states than it
  is inside the sim. **Not checked yet:** which step-0 inputs differ between sim and real windows at 0–1 left (seconds until the losers
  are back, lead, minute, what is up). That is the next measure.

## What differs at the moment the fight ends (m34 / m35, 29 Nov; Luke: "Explore and resolve this issue, actually look into it")

Real: `m34_window_inputs.py` (run record `20261128T214051Z`), `m35_window_refit.py` (`20261128T220354Z`, 1,195 s). Sim:
`m34_window_inputs_sim.js` (v56 copy, step-0 inputs recorded in fwRun; `m34_window_inputs_sim.json`), plus fight sizes read from the same
copy's fight records (72 drafts × 20 seeds, in the tab; numbers below).

| Won fight, 0 structures left | Real (96) | v56 (935) |
|---|---|---|
| Winners / losers alive at the last kill | 4.46 / **1.18** | 4.61 / **2.21** |
| Winner's kills in the fight | 2.36 | 2.41 |
| Losers already dead before the fight (dead at the last kill − fight kills) | **1.46** | **0.38** |
| s until the first / last loser is back | 18.9 / 51.8 | 40.6 / 58.7 |
| Lead (k) / minute / Baron buff | 8.3 / 32.3 / 48% | 7.7 / 37.9 / 31% |
| Nexus up at the fight's start | 100% | 94% |
| Window takes something at step 0 (real share; fitted chance on these inputs) | 96%; 85% | 82%; 86% |
| First take is the Nexus | 93% | 66% |

Losers already dead before the fight, by structures left: real 1.46 / 1.40 / 0.63 / 0.12 (0 / 1 / 2 / 3 left), 0.04 with no lane open; v56
0.38 / 0.47 / 0.30 / 0.28, 0.18 with no lane open. Fight sizes themselves match (winner kills real 2.36–3.03 by structures left; sim 2.2–2.4).

**What this says (two causes, both measured):**
1. **The main one: real games finish a siege, the sim restarts it.** In real games, the fight that ends a game at 0–1 left usually comes
   while about 1.5 defenders are still dead from earlier kills (a pick or the previous fight of the same push, more than 20 s before). The
   sim's fights don't follow up on dead defenders (0.4), so its open-base fights start nearly 5v5-fresh, more of them are narrow wins
   (56% ahead by only 1–2 at 0 left v 21% real), the Nexus is chosen less (stage 2 reads the alive edge), and the sim needs 2.3x as many of
   these fights per game. This is about when fights start, not about the window model.
2. **Smaller: the window model under-predicts finishing at 0 left even on real states** (step 0: fitted 81–83% v real 93–100% held out;
   replay 0 left ahead 3+: 88–92% v 96–100%). m35's interaction terms (exposed structure × enemies alive) were chosen by CV and improve
   held-out log loss (stage 1 0.3107 v 0.3156 from 1 Sep, 0.3084 v 0.3112 Worlds; stage 2 0.1432 v 0.1522, 0.1424 v 0.1489), but don't fix
   this calibration (0 left fitted 0.81 either way): only 96 real 0-left fights, so the pooled model is pulled to the bulk.

**Next (not built):** measure and fit when fights start relative to dead defenders: real v sim chance that a new fight starts within N s
while the other side has players dead, by structures left and players alive. Checked in `js/sim-engine.js` (fight count, lines
339–354): the per-minute fight count reads phase, lead, monster / buff up, pace style, a fight last minute and kills in the last 2 min, but
no players dead and no structure state, and each fight's start second is uniform in the minute (0–55 s), not tied to respawns. That is the
fix for cause 1, and should also cut the number of open-base fights. Cause 2 would need a small exposed-base sub-model shrunk toward the
pooled one (few real fights), decided after cause 1 is tested.

## Not covered

- Lane choice inside a window (uniform). Towers in outside chains (as v56: none). The who-wins 1,000-sim test (D4, as v55 / v56).
