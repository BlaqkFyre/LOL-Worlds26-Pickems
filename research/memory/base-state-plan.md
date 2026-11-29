# Plan: the state-based base model (v57 candidate)

29 Nov 2026 AEST. Status: **steps 0 and 1 done (29 Nov; both pass rules met; results below); step 2 (build v57) waits for Luke's OK. The test before the build (m30) found games are not shorter.** Luke's decisions:
D1 10 s slices, D2 T3s included; D3 and D4 not yet answered (plan defaults: Nexus as v51; shape checks). Luke (28 Nov): "take structures only when the death timers and players alive
make sense, from the live state, not draws"; plan the state-based base model after the v56 fix. v56 is `f98982e` (pushed).

## Step 0 results (29 Nov, Luke: "Run")

Real: `m28_base_state_measure.py` (run record `20261128T193058Z`, 429 s; `research/model/memory/m28_base_state_measure.json`).
Sim: `m28_sim_trace.js` (72 Worlds drafts × 50 seeds, instrumented copy = app engine on 60 of 60 games;
`research/model/memory/m28_sim_trace.json`). The comparison uses the **same reading on both** (fights = kills under 20 s apart, winner
by kills; windows and outside chains as m23 / m25). The engine's own path labels give different splits (kept in the file).

| Measure | v56 | Real from 1 Sep (151) | Real Worlds (94) |
|---|---|---|---|
| Base takes outside windows a game (T3 / inhibitor / nexus tower / Nexus) | 2.49 | 1.01 | 0.78 |
| ... T3s that start an outside push | 0.94 | 0.40 | 0.28 |
| ... inhibitors that start one | 0.49 | 0.05 | 0.07 |
| Outside takes with all 10 alive | 82% | 66% | 59% |
| Outside takes with all 5 enemies alive | 91% | 74% | 66% |
| Base takes inside windows a game | 6.0 | 5.4 | 5.3 |
| Loser opens a lane back | 10.8% | 2.6% | 3.2% |
| Winner's first T3 to the Nexus, median | 399 s | 62 s | 61 s |
| Inhibitors / nexus towers a game | 2.71 / 2.77 | 1.67 / 2.05 | 1.51 / 2.01 |

- **Pass rule met:** v56's outside base takes happen with more players alive than real ones (82% v 59–66% all 10 alive), and there are
  2.5–3x as many of them. Inside windows the sim is close to real.
- **T3s are the biggest outside start** (0.94 a game v 0.28–0.40), so D2 (T3s in this model) matters more than the plan assumed.
- 45+ min games: the loser opens a lane back in 29% of them (v56), 5% of shorter ones.
- **Game 2 traced** (in the json): blue opens top at 33:44 with all 10 alive (a T3 from the segment draws); red's T3 at 49:29 also with
  all 10 alive; two blue window takes (37:52, 42:56) come with all 10 alive and no one left to respawn (windows can run on after the
  losers are back, a window-model question, not this one).

## Step 1 results (29 Nov; Luke: T3s included, 10 s slices)

`m29_base_state.py` (run record `20261128T195252Z`, 888 s; `research/model/memory/m29_base_state.json`). 293 of 305 real outside-push
anchors land in a row (12 fall in slices that overlap a window); 1 anchor's target was not hittable at its slice start by the rules (set
hittable). Slices: 18,094 train (178 starts: 124 T3, 26 inhibitor, 28 nexus tower), 7,302 from 1 Sep (75), 4,678 Worlds (40). Ridge 3 / 100
(app copy 3 / 30). 46 numpy "mean of empty slice" warnings came from `s3_rates.py` (as in m26), not from this fit.

| Log loss per slice (lower is better) | Full | Today's inputs | Base share |
|---|---|---|---|
| Held out from 1 Sep | 0.05063 | 0.05127 | 0.06008 |
| Held out Worlds | 0.04634 | 0.04711 | 0.05178 |
| Walk-forward from 1 Sep (half-life 240 days, chosen on August) | 0.05122 | 0.05194 | 0.05937 |
| Walk-forward, Worlds slices | 0.04686 | 0.04767 | 0.05183 |

- **Pass rule met** on both held-out sets, and the walk-forward test agrees. The gain over today's inputs is small (about 1.3–1.7%).
- **Starts per game** (real | fitted): from 1 Sep 0.54 | 0.46, Worlds 0.45 | 0.45. From 1 Sep the model is short on starts with all 5
  enemies alive (60 real v 41.5 fitted).
- **What the fit says** (stage 1): the structure state carries most of it (open lanes +0.94, lanes ready for a T3 +0.57, Baron +1.44,
  Elder +0.70, a base take in the last 60 s −0.52), seconds until all enemies are back +0.43 per 10 s, players alive themselves small
  (own −0.08, enemy +0.05). **Own base under attack is +0.77** (the side just hit starts its own push: base trades are real, but rare,
  0.03 of real games). Stage 2 is near equal shares (ridge 100).
- Players alive matter little *outside* windows because real outside starts mostly have everyone alive; the windows already handle the
  states with enemies dead. So v57's effect on length depends on how often the sim sits in the states the model rates high, which step 2
  measures.

## Test before the build (29 Nov; Luke: "Check if games are shortened and open bases attacked not left open for ages")

`m30_base_state_test.js` (engine copy in page memory with the m29 app block; "off" = app v56 on 60 of 60 games; 72 Worlds drafts × 50
seeds; `research/model/memory/m30_base_state_test.json`). 0 rule breaks in both.

| Measure | v56 | State-based test | Real (from 1 Sep / Worlds) |
|---|---|---|---|
| Length median | 37.9 min | 37.9 min | 31.8 / 33.1 |
| 45+ min | 22.9% | **25.5%** | 3.3% / 4.3% |
| Outside pushes started a game | 1.64 | 1.55 | 0.53 / 0.43 |
| Loser opens a lane back | 10.8% | 9.4% | 2.6% / 3.2% |
| Winner's first T3 to the Nexus, median | 399 s | 353 s | 62 / 61 s |
| Open lane: T3 to that side's next base take, median | 60 s | 47 s | not measured |
| Open lane left 3+ min / 5+ min | 22% / 11% | 18% / 10% | not measured |
| Eligible 10 s slices a game (both sides) | – | 113 | 50 (m29 app copy) |
| Starts the model draws a game | – | 1.32 | 0.48 |

- **Games are not shorter** (45+ min goes up 2.6 points); open lanes are attacked a little sooner, but not much.
- **Why:** the model's chance per slice is about real (1.2% v 1.0%), but the sim has **2.3x as many slices** with a base target open
  outside windows (113 v 50 a game; 224 in its 45+ min games). Sim teams sit with T2s / T3s down outside fights far longer than real
  teams, so the start model cannot fix length on its own. Real T3s mostly fall inside won-fight windows (1.3 a game v the sim's 1.0 by
  the same reading), and the window model has no tower option, so lane towers in windows come only from the segment draws.
- Game 2 ends 38:46 in the test (v56 54:36): one game, not a trend.

## What is still a draw in v56 (read from `js/sim-engine.js`)

Outside won-fight windows and outside chains, base structures start from two draws that don't read who is alive:

1. **The per-minute base push start** (`sim-engine.js:552–566`): one logistic per side per minute (`FW.outside.base_push.coef`). Its terms:
   time (from 25, from 35), gold lead, v1, Baron, Elder, enemy inhibitors down, open lanes, lane just opened, base take last minute, kills
   this / last minute, clear fight win, siege style. **No players alive, no death timers, no structures left.** The state is read at the
   minute's start (`t0`), then a take time is drawn later in the minute.
2. **Which structure first** (`:573`): a nexus tower if an inhibitor is down and a fixed share `P.nexus_tier_share` says so, else an
   inhibitor. Then under B2 (`:575`, `:588`) the outside model runs the rest from that take.
3. **Lane T3s** come from the segment draws (`:514–543`), which also have no players-alive terms; under B2 each T3 outside a span starts an
   outside chain (`:545–547`).

Inside windows and chains the model already reads the live state (players alive, seconds until the first and last enemy is back, step, lead,
buffs, what is up), so the gap is only in what *starts* a base push outside a fight.

## What we already know from real games (saved results, not re-checked here)

- **Dead players are the strongest base-push input** (m17, `base-push-report.md`): adding enemies dead / own dead to the per-minute start
  model improved held-out log loss 0.4220 → 0.4160 (from 1 Sep) and 0.3845 → 0.3751 (Worlds), more than any other group. Push-start share by
  enemies dead: 0 dead 15%, 1 32%, 2 38%, 3 49%, 4 61% of team-minutes. Own base under attack: 39% v 16%.
- **The per-minute unit hides the state** (m17's "catch"): a minute that *starts* with the Nexus exposed is one where the push already
  stopped, so a per-minute fit learns "rarely push at 0 left" (9% v 53% at 3 left). Measuring the state at the second removes most of this.
- **Real games end in the push that opens the base** (m16): once the winner opens a lane, real games end a median 68 s later; the loser opens
  a lane back in 7.6% of real games (v54 sim 23%). Not yet measured for v56.

## Why this is where game length is (worked example)

**Game 2 of Luke's T1 v TES series** (seed 3187772510790416; T1 Jayce / Jarvan IV / Viktor / Xayah / Poppy v TES K'Sante / Pantheon /
Syndra / Kalista / Seraphine). From `research/model/memory/m27_app_check.json`:
- **v55:** red ends it at 35:48 (with the illegal Nexus tower at 35:09).
- **v56:** the rules stop that, and the game runs to **54:36**. Between 37:52 and 54:36 the two bases trade **15 base structures**: blue takes
  an inhibitor at 37:52, red at 41:14, blue a nexus tower at 41:47, blue an inhibitor at 42:56, red three structures at 48:12–48:36, red an
  inhibitor at 50:54, blue two at 52:21–52:28 and another at 53:19, then red ends it with four takes at 54:19–54:36.
- **Not checked:** how many players were alive on each side at each of those takes, and which came from the per-minute start, a T3 chain or
  a window. Step 0 traces this game with an instrumented copy of the engine (in the page only) before anything else.

What the new model would change in this game: every one of those outside takes would first need the live state to support a push at that
second (for example, enemies dead or about to respawn late, own team alive, own base not under attack). If most of the trades happened with
all ten players alive, the new model makes them rarer and the game ends in an earlier push. **This is the hypothesis step 0 tests; it is not
a result.**

## The model (proposed)

**One "does a side start a base take now, and which" model, read every 10 s from the live state.**

- **When it's read:** every 10 s slice of game time, for each side with a lane open (a T3 down and still down at that second), outside that
  side's own windows and chains. *Slice length is a decision for Luke (D1).*
- **What it chooses** (conditional logit, as the window model's stage 2): nothing, or one of the base structures hittable at that second
  (an inhibitor that is up, a nexus tower while an inhibitor is down, the Nexus while an inhibitor is down and no nexus tower stands). The
  structure rules from v56 decide what is hittable; the model picks among them. This replaces both `P.nexus_tier_share` and the push size draw.
- **Inputs** (all kept, Luke 12 Nov; each from the live state at that second):
  - players alive on each side; seconds until the first and the last dead enemy is back; own dead;
  - structures left to the Nexus; inhibitors down; open lanes; lane just opened (60 s); a base take in the last 60 s; own base under attack;
  - gold lead, v1, Baron, Elder, from 25 / from 35, siege style;
  - kills in the last 60 s (net).
- **After the first take:** the outside chain runs the rest (B2, unchanged), so a push's later steps still come from the joint model.
- **The Nexus outside a won fight:** kept as v51 (only after a won fight, before the losers are all back), unless step 0 finds real games
  do otherwise (D3).
- **Lane T3s:** stay on the segment draws in this slice (D2).
- **Shrink toward averages:** ridge chosen by 5-fold CV by game on training games (as m25 / m26).

**Fitted rows:** every real 10 s slice with a lane open for that side, outside that side's windows and chains (the same window and chain
spans m26 used), from the gol.gg timelines, with alive counts from `push_common.dead_intervals` (death timers from the wiki, levels from
the file's XP). Row counts: not checked (m17 had 2,604 team-minutes with a lane open to 10 Nov; slices outside windows will be fewer than
6 per minute).

**Per-minute tables refitted to match** (as m21 / m26 did): the per-minute base push start goes away when this is on, so nothing else
needs refitting except anything that read `lastBase` (base take last minute) — checked in step 2.

## Steps (each stops for Luke's OK)

**Step 0 — measure, no app change** (`research/memory/m28_base_state_measure.py` + `m28_sim_trace.js`):
- **Real** (gol.gg timelines, games to 10 Nov, Worlds separately): inhibitors, nexus towers and base structures per game; the loser opening a
  lane back; time from first base structure to the Nexus; every base take outside windows and chains by players alive on each side and
  seconds until the enemies are back; outside-window Nexus falls (for D3).
- **v56** (72 Worlds drafts × 50 seeds, in a page tab, instrumented copy in page memory only): the same counts; for every base take, which
  path took it (window, chain, per-minute start, T3 chain) and players alive at that second; where 45+ minute games spend their time.
- **Game 2 traced** take by take with players alive.
- **Pass to go on:** v56's outside base takes happen with more players alive than real ones (if not, this model won't shorten games and the
  plan changes before any fit).

**Step 1 — fit** (`m29_base_state.py`, research and app copies, about as long as m26: not timed):
- Port check: none needed for a new table, but the replay of today's per-minute start on the same minutes must reproduce `FW.outside.base_push`.
- **Held-out scores** (research copy, from 1 Sep and Worlds): log loss per slice v a base-rate model, and, rolled up to minutes, v today's
  per-minute start (same rows). The new model must beat today's on both.
- **No-sim replay** of real games: fitted v real share of base takes by players alive and structures left.
- Walk-forward test alongside, as CLAUDE.md asks (weekly from 1 Sep).

**Step 2 — build v57** (only if step 1 passes):
- `m29 --write-app` writes `SIM_TABLES.base_state`; `js/sim-engine.js` gets `base_state: "v1"` (on by default; "off" replays v56): the
  per-minute base push block (`:552–590`) is replaced by the 10 s reads under the setting; cache v57 on all 12 tags.
- Checks (`m30_app_check.js`, 72 × 50): "off" = v56 fingerprint (and the v55 / v54 chain); 0 rule breaks; length, 45+, 50+, kills, blue win,
  inhibitors and nexus towers per game, loser opens back, first base structure to Nexus, against v56 and real; game 2 re-traced; page check
  at desktop and 375 px with a played series and its export (not done for v56).

**Files touched:** new research scripts and results; `js/sim-tables.js` (new block, written by the script); `js/sim-engine.js`;
`index.html`; docs (CLAUDE.md code map, SESSION_NOTES, memory README). `core.js` / `tournament.js` unchanged: the game record `pack()` stores
keeps its shape.

## Decisions for Luke

- **D1. Slice length.** 10 s (my pick: close to "the second it falls", and 10 s matches how fast alive counts change in a fight) or 30 s
  (fewer rows, coarser state) or a take-time-first draw inside each minute (keeps the minute model, checks state at the drawn second).
- **D2. T3s in this slice?** Keep lane T3s on the segment draws for now (my pick; one slice at a time) or put T3s in the same model.
- **D3. The Nexus outside a won fight:** keep v51's rule (my pick) unless step 0's real counts say otherwise.
- **D4. Who-wins test:** the 1,000-sim who-wins test runs on the research sim, which doesn't have v51–v56's rules, so app-only versions have
  been judged on shape checks and blue-win share. Keep that for v57, or port the rules to the research sim first (a bigger job).

## Risks

- If v56's long games come from windows that fail to finish (not outside pushes), step 0 shows it and this model won't fix length.
- Fewer outside pushes could make games *longer* where real teams do push with everyone alive; the fit decides, not a hand-set rule.
- Rows per slice are not independent (one push spans several slices); CV by game handles the ridge, scores are per slice.
