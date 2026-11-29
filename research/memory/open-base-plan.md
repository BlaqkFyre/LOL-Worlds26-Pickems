# Plan: finishing games once the base is open (v58 candidate)

29 Nov 2026 AEST. Status: **fitted and tested (29 Nov; Luke: "fit and test together"); A + B passes the bar; nothing built.** Luke played v57 (HLE 3–1 DK, Bo5 Fearless, Champ Select; export
`series_HLE-DK_3-1_Bo5_2026-11-29.md`) and asked for the plan after sharing it. Follows `fight-start-plan.md` (m41: follow-up fights fire as
fitted; the sim still sits in open-base states 3–6x as long as real, because windows at an open base don't finish).

## What the series shows

| Game | Length | Kills | Notes |
|---|---|---|---|
| G1 (seed 3922019412138416) | 42:53 | 6–25 DK | Base open from 31:20, Nexus at 42:53 (below) |
| G2 (seed 2290844769982461) | 28:12 | 16–1 HLE | Clean: soul and a 5–0 fight at 27:34, two nexus towers, Nexus at 28:12 |
| G3 (seed 1324625959189668) | 30:39 | 18–5 HLE | Clean: 3–0 fight 30:08, two nexus towers both at 30:32, Nexus at 30:39 |
| G4 (seed 2795782600220825) | 28:48 | 19–3 HLE | A follow-up as designed: nexus tower 28:08, a 2–0 fight 28:15, nexus tower 28:36, Nexus 28:48 |

**Worked example, G1 (DK red), from the export's play-by-play:**
- 31:01 DK win a fight 4–0. The window takes the bot inhibitor (31:20) and a nexus tower (31:23); the second nexus tower falls at 31:46,
  45 s after the last kill (real nexus tower to nexus tower gap: median 4 s, m17). The Nexus is then exposed with 0 left, but the window
  stops: no Nexus. The losers were dead from 31:01; whether all were back by 31:46 is not in the export (it is in a replay of the seed).
- 32:05 HLE win a fight 3–2; DK take the mid inhibitor tower (32:37), Baron (33:37) and the top inhibitor tower (33:40). All three of
  HLE's lanes are open, DK have Baron and lead 19–5 in kills (counted from the play-by-play).
- **33:40 to 42:01: one kill in eight minutes (37:41).** DK break inhibitors one at a time with no fight (38:07, 39:27, 41:51) while
  HLE's nexus towers respawn. Then 42:01 2–0, 42:19 nexus tower, 42:37 3–1, 42:42 nexus tower, 42:53 Nexus.
- Two things a real team would not do here: stop the 31:01 window without the Nexus, and go eight minutes with the base open, Baron up
  and a 14-kill lead without forcing a fight.

## What the data already says (no new runs)

| Real v v57 | Real (m36 / m33, all 640 games) | v57 (m40, 72 drafts × 50) |
|---|---|---|
| Won fight with 0 left ends in the Nexus | 95% | 76% |
| Window takes something at step 0, 0 left (held out) | 93–100% | 81% fitted (m35) |
| Fight starts per 10 s, nobody more dead, ahead side's base 0–1 left | 17.4% | 11.5% |
| Fight starts per 10 s, nobody more dead, 2 left | 9.8% | 9.1% |
| Fight starts per 10 s, nobody more dead, no lane open | 7.8% | 7.85% |

So two gaps, matching G1's two moments:
1. **The window at an open base stops too often** (step 0 and later steps; the take times between base structures also run long).
2. **With the base open and everyone alive, real teams start fights about 1.5x as often as the sim** (17.4% v 11.5% per 10 s at 0–1
   left). The per-minute fight count has no structure-state term (checked in `js/sim-engine.js`, lines 339–354 at v56), and the follow-up
   hazard only covers slices with a dead edge.

## Proposed (each part fitted, tested in an engine copy before any build)

**A. Open-base window sub-model.** The window model (stage 1 take or reset, stage 2 which) refitted on won fights that start with 0–1
structures left, **shrunk toward today's window model** (ridge on the difference from today's coefficients; strength by 5-fold CV by game on
training games). Data: 96 + 110 real fights (gol.gg timelines, all games), training before 1 Sep; held out from 1 Sep (29 / 23 fights)
and Worlds (13 / 17). Same inputs as today's window model (players alive, seconds until the first / last loser is back, step, lead, v1,
buffs, minute, what is up). Checked: held-out log loss and step-0 calibration v today's; no-sim replay of real fights (Nexus share by
structures left and alive edge).

**B. Fight starts at an open base with nobody more dead.** Extend the follow-up hazard (m37 form) to slices with dead edge 0 where a lane
is open (3 / 2 / 0–1 left), fitted on those real slices with today's count as the offset, so it only adds what the count misses; today's
count stays for slices with no lane open (where it already matches real). Checked: held-out log loss v the offset alone; cells v real.

**Test (engine copy, 72 Worlds drafts × 50 seeds, v57 off = app):** A alone, B alone, A + B. Measures as m40 (length, 45+ / 50+, kills,
blue win, rule breaks, Nexus share by structures left, fight-start cells, slices a game in open-base states), with the m40 reading fixed
to drop slices after the winner is set. G1's seed replayed in each. **Promising bar (set now):** 45+ min falls 3+ points from v57's
17.5% and the median falls, 0 rule breaks, blue win within 2 points, kills not further from real (v57 31.1, real 26.3).

**Build (v58, only if the test passes and Luke OKs):** settings on by default with "off" replaying v57, tables written by the fit
script, cache v58, checks as m40 plus a page check with a played series and its export.

## Open questions for Luke

- **Q1:** test A and B together as above (my pick), or A first on its own.
- **Q2:** G1's 45 s from the last kill to the second nexus tower: the window's take times come from real quantiles by option and alive
  edge; a separate look at take times between base structures could go in this work or wait.

## Results (29 Nov)

**Fits** (`m42_open_base_fit.py`, run record `20261129T052446Z`, 915 s; `research/model/memory/m42_open_base_fit.json`):
- **A** (shift on today's window model, 0–1-left steps; 201 training steps, ridge 100 / 100 by CV; app copy 10 / 300). Held out, take-or-reset
  log loss shifted v today's: 0.140 v 0.196 (from 1 Sep, 81 steps), 0.081 v 0.172 (Worlds, 46); which-option 0.165 v 0.164, 0.023 v 0.034.
  Take at step 0, real v fitted: 0 left 93% v 90% (today's 81%) from 1 Sep, 100% v 94% (83%) Worlds; 1 left 100% v 95% (89%), 94% v 92%
  (85%). No-sim replay, Nexus with 3+ up: 0 left 96% v 94% (88%) from 1 Sep, 100% v 96% (92%) Worlds; 1 left 94% v 90% (76%), 100% v 87% (73%).
- **B** (open-base slices with nobody more dead; 3,618 training slices, 379 fights): held out 0.3200 v 0.3231 (from 1 Sep), 0.2943 v 0.2977
  (Worlds) against the same inputs without the base terms. Still under real at 0–1 left (fitted 15% v real 21% from 1 Sep, 13% v 24% Worlds).

**Engine-copy test** (`m43_open_base_test.js`, both off = app v57 on 60 of 60; 72 Worlds drafts × 50 seeds; `m43_open_base_test.json`):

| Measure | v57 | A | B | A + B | Real (from 1 Sep / Worlds) |
|---|---|---|---|---|---|
| Length median | 36.2 | 36.0 | 35.6 | **35.3** | 31.8 / 33.1 |
| 45+ / 50+ min | 17.5% / 7.9% | 17.1% / 7.7% | 14.8% / 5.4% | **14.3% / 5.3%** | 3.3% / 4.3%; 0% Worlds 50+ |
| Kills / blue win | 31.1 / 58.7% | 30.8 / 58.3% | 31.0 / 58.6% | 30.7 / 58.6% | 26.3 / 56.9% |
| Nexus share, open-base won fights 0 / 1 left | 76% / 50% | 83% / 58% | 75% / 50% | 82% / 59% | 95% / 85% |
| Winner's first T3 to the Nexus, median | 320 s | 307 | 286 | 275 | 61–62 s |
| Fight starts per 10 s, nobody more dead, 0–1 left | 6.6% | 6.2% | 13.3% | 12.7% | 17.4% |
| Rule breaks | 0 | 0 | 0 | 0 | – |

- **A + B passes the bar** (45+ −3.2 points, median −0.9 min, 0 rule breaks, blue win −0.1 point, kills 31.1 → 30.7). A alone moves the
  Nexus share but barely the length; B carries most of the length; together they add.
- **Game 1 of Luke's series** replays exactly in v57 (DK, 42:53, 6–25); with B or A + B, DK end it at 34:39 (T3 29:55, inhibitor 34:24,
  nexus towers 34:26 / 34:32, Nexus 34:39).
- The fight-start cells here drop slices from the minute the winner was set, which also drops the deciding minute's fights; their
  ahead-side win shares are biased low (not shown).

**Kill participation and disparity** (Luke: "also a thing in other games"; same run, real = the 72 Worlds games):

| Measure | Real | v57 | A + B |
|---|---|---|---|
| Kills per game | 26.3 | 31.1 | 30.7 |
| Kill margin, median / 90% | 10 / 16 | 10 / 18 | 10 / 18 |
| Loser's kills, median / 90% | 8.5 / 12.9 | 9 / 19 | 9 / 19 |
| Loser on 3 kills or fewer | 6.9% | 10.0% | 10.4% |
| Won by 15+ kills | 22.2% | 24.4% | 22.1% |
| Winner's share of kills | 67.8% | 67.9% | 67.9% |
| Kill participation, winners TOP / JGL / MID / ADC / SUP | 56 / 75 / 71 / 70 / 77% | 53 / 70 / 65 / 65 / 74% | 54 / 70 / 65 / 65 / 74% |
| Kill participation, losers | 51 / 74 / 65 / 65 / 76% | 48 / 66 / 60 / 59 / 70% | 47 / 66 / 60 / 59 / 70% |

- **Disparity:** the winner's share of kills and the share of 15+ blowouts match real; the sim has more games where the loser gets 3 or
  fewer (10% v 7%) and a long tail of high-kill losers (90th percentile 19 v 13, the long games). Not changed by A + B.
- **Kill participation is 3–8 points low in every role**, most in jungle (losers 66% v 74%), mid and ADC. Lower kill participation
  means fewer players credited per kill (assists per kill not measured here). Not changed by A + B; a kill-credit question (m9's assist model), for a separate plan.

