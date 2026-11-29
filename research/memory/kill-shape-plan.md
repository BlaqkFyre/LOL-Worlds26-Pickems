# Plan: kill shape (kill participation, high- and low-kill games, role kill share)

29 Nov 2026 AEST. Status: **step 2 fitted and tested (29 Nov): the refit does not help; the cause is in the engine (results at the end). Nothing built.** Luke: "Kill part, also wary of high kill vs super low
kill games, like some in md I gave you. Also check real vs sim for role kill share."

## Measured (m44)

Real: `m44_kill_shape.py` (Oracle's Elixir file, run record `20261129T055710Z`; `research/model/memory/m44_kill_shape.json`): Worlds 2026
(98 games, play-ins included), majors from 1 Sep (256), majors 2026 (2,888). Sim: `m44_kill_shape_sim.js` (app v57, 72 Worlds drafts × 50
seeds; `m44_kill_shape_sim.json`). Kill participation = (kills + assists) / team kills, per player, averaged.

| Measure | Real Worlds | Real majors 2026 | v57 |
|---|---|---|---|
| Kills per game, median / 90% | 26 / 34 | 28 / 40 | 30 / 45 |
| Games with 40+ kills | 1% | 11% | **21%** |
| Games with 15 or fewer | 5% | 4% | 5% |
| Loser on 3 kills or fewer / 1 or fewer | 7% / 1% | 9% / 2% | 10% / 2% |
| Won by 15+ kills | 19% | 21% | 24% |
| Winner's share of kills | 68% | 69% | 68% |
| Loser's kills, 90% | 13 | 16 | **19** |
| Kill share by role, winners (top / jng / mid / bot / sup) | 19 / 22 / 25 / 30 / 5% | 18 / 22 / 25 / 31 / 5% | 19 / 21 / 25 / 30 / 5% |
| Kill share by role, losers | 18 / 21 / 28 / 28 / 5% | 19 / 23 / 25 / 28 / 6% | 19 / 22 / 25 / 28 / 6% |
| Kill participation, winners | 56 / 73 / 69 / 69 / 76% | 54 / 72 / 67 / 69 / 76% | 53 / 70 / 65 / 65 / 74% |
| Kill participation, losers | 48 / 72 / 62 / 65 / 74% | 49 / 71 / 63 / 62 / 71% | 48 / 66 / 60 / 59 / 71% |
| Assists per team kill, winners / losers | 2.42 / 2.24 | 2.37 / 2.19 | 2.28 / 2.11 |

**By game length** (kills per game | kills per minute):

| Length | Real Worlds | Real majors 2026 | v57 |
|---|---|---|---|
| Under 28 min | 25.2 \| 0.96 | 25.7 \| 1.00 | **21.2 \| 0.84** |
| 28–33 | 26.3 \| 0.87 | 27.4 \| 0.90 | 25.4 \| 0.83 |
| 33–38 | 25.8 \| 0.73 | 30.0 \| 0.85 | 28.8 \| 0.82 |
| 38–45 | 27.3 \| 0.69 | 33.7 \| 0.83 | 34.7 \| 0.84 |
| 45+ | 29.0 \| 0.60 | 38.7 \| 0.81 | **43.0 \| 0.85** |

**What this says:**
1. **Role kill share matches real** (each role within about 1–2 points of the majors; losers' mid 25% v Worlds 28%, majors 25%).
2. **Kill participation is a little low, mostly jungle:** 1–4 points under the majors for winners (bot most), 3–5 for losers' jungle, mid and bot;
   assists per kill about 4% low (2.28 v 2.37). Smaller than the earlier comparison with the 72 app games suggested (those are Swiss and
   knockout only).
3. **The big gap is the kill rate over a game:** real kills per minute fall as games get longer (majors 1.00 → 0.81, Worlds 0.96 → 0.60),
   so real kill totals barely grow with length; the sim's rate is flat (0.82–0.85), so its short games have too few kills and its long
   games too many. That makes the high-kill games (40+: 21% v 11% majors, 1% Worlds) and the loser's long tail (19 kills at the 90th
   percentile v 13–16). It is partly length (fixing long games helps), but even at the same length the sim's short games are 4 kills short
   and its 38+ minute games several kills high at Worlds.
4. **Blowouts and very low losers are close to the majors** (loser on 3 or fewer 10% v 9%; won by 15+ 24% v 21%), above Worlds (7%, 19%).

## Proposed (each step stops for Luke's OK)

**Step 1, measure where the flat rate comes from** (no app change): real v sim by game minute and by game state: fights started per
minute, kills per fight, and the share of fights that are picks v teamfights, split by game length (short / medium / long games) and by
gold lead. Expected to show whether real short games have more fights early (stomps) or bigger fights, and whether real long games slow
down (fewer fights per minute late, around Baron / Elder setups). The sim's per-minute fight count reads phase, lead, monsters, buffs,
pace and recent kills, and fight sizes come from tables by type and phase.

**Step 2, fit what step 1 points to**, likely terms in the fight count and fight size for game state (lead, structures, how long the
game has gone on), with today's tables as the port check, held-out scores and an engine-copy test. Bar to set before the test: kills
per minute by length band and 40+ kill games closer to real, length and blue win not worse.

**Step 3, kill participation** (smaller): measure assists per kill by role and fight size, real v sim, through kill credit v2's assist
model (m9: window, role, same lane, fight size, side B, died earlier, already in a kill) and who is in the fight (jungle's low share
suggests the jungler is missing from fights it joins in real games). Refit only if the measurement shows which part is off.

**Pending from earlier:** A + B (open-base finishing) passed its test (45+ 17.5% → 14.3%) and waits for an OK to build as v58. Building
it first would also cut some long, high-kill games; step 1 can run on v57 or on A + B.

## Step 1 results (29 Nov; Luke: "Step 1 and continue kill shp first")

Real: `m45_fight_rate.py` (gol.gg timelines, 640 games, run record `20261129T060325Z`; `m45_fight_rate.json`). Sim: `m45_fight_rate_sim.js`
(app v57, 72 Worlds drafts × 50 seeds; `m45_fight_rate_sim.json`). Fights = kills under 20 s apart, both sides.

| Game length, minute band | Real: fights / min | Sim | Real: kills per fight | Sim | Real: kills / min | Sim |
|---|---|---|---|---|---|---|
| under 28, 20–25 | 0.52 | 0.56 | **2.91** | **2.41** | 1.52 | 1.35 |
| under 28, 25–30 | 0.88 | 0.80 | 3.17 | 2.86 | 2.80 | 2.27 |
| 33–38, 25–30 | 0.37 | 0.40 | **2.46** | **2.67** | 0.92 | 1.07 |
| 38–45, 25–30 | 0.37 | 0.38 | 2.38 | 2.56 | 0.89 | 0.98 |
| 38–45, 30–35 | 0.41 | 0.41 | **2.33** | **2.64** | 0.94 | 1.08 |
| 45+, 25–30 | 0.28 | 0.35 | 2.12 | 2.60 | 0.59 | 0.91 |
| 45+, 30–35 | 0.32 | 0.37 | 2.21 | 2.65 | 0.71 | 0.97 |
| 45+, 35+ | 0.39 | 0.43 | 2.86 | 2.79 | 1.13 | 1.21 |
| all games, 0–14 | 0.23–0.31 | 0.26–0.29 | 1.5–1.8 | 1.6–1.8 | 0.41–0.54 | 0.42–0.51 |

| Gold lead at the fight's minute | Real: fights / min | Sim | Real: kills per fight | Sim | Real: 1-kill share | Sim |
|---|---|---|---|---|---|---|
| 0–2k | 0.33 | 0.31 | 1.90 | 2.01 | 58% | 55% |
| 2–5k | 0.43 | 0.40 | 2.38 | 2.34 | 46% | 47% |
| 5–10k | 0.45 | 0.46 | 2.74 | 2.50 | 38% | 42% |
| 10k+ | 0.51 | 0.52 | 2.99 | 2.55 | 33% | 40% |

**What it says:**
- **How often fights start is about right** at every length, minute and lead (the 45+ games' middle minutes run a little high).
- **How big fights are is set by the clock in the sim, by the game state in real games.** The sim's fight type (small / skirmish /
  teamfight) is mostly phase (teamfight +2.27 log-odds at 35+ v 0–13) with a weak lead term (+0.04 per 1k), and sizes come from tables by
  type and phase. Real fights grow with the gold lead (1.9 → 3.0 kills from even to 10k+; sim 2.0 → 2.6), so stomps are bloody and
  even long games stay small (real 2.1–2.5 kills per fight in the middle of 38+ minute games; sim 2.6–2.7).
- This is what makes the sim's short games short of kills and its long games kill-heavy, on top of their length.

## Step 2 plan (not started; stops for Luke's OK)

**Refit fight type and size on the game state** (research/sim3/s3_fighttypes.py's definitions: type = the larger side's players seen
in the fight, 1–2 small, 3 skirmish, 4–5 team fight; size = kills in the fight by type):
- **Type** (multinomial): today's inputs (phase, abs lead, monster up, buff up, kills in the last 2 min) plus abs-lead bands (2–5k,
  5–10k, 10k+) and their interaction with the late phases, and the leader's structures left (base open). Chosen by CV by game on training
  games; held out from 1 Sep and Worlds against today's.
- **Size** (kills given type): the tables by type and stage, plus a lead band split where the data has enough fights (shrunk toward
  today's tables otherwise).
- **Port check first:** with only today's inputs, the refit gives today's `fight_typed` tables.
- **Engine-copy test** (72 × 50; v57 off = app): kills per minute by length band and the lead table above, 40+ kill games, the loser's
  90th percentile, length, blue win, kill participation. **Bar (set now):** 40+ kill games and the kills-per-fight-by-lead gap both
  closer to real by half or more, kills per game closer to real, length and blue win not worse.
- Kill participation (step 3) after this.

## Step 2 results (29 Nov; Luke: "Fit test")

**Refit** (`m46_fight_size_state.py`, run record `20261129T062116Z`; `m46_fight_size_state.json`): port check exact (type_early largest
difference 0.00005, size tables identical). Held out, new v today's: type log loss 0.8736 v 0.8737 (from 1 Sep), 0.9007 v 0.8965 (Worlds,
worse); size 1.2329 v 1.2338, 1.2574 v 1.2567 (worse); the size shrink chose k = 1000 (close to today's tables). **Today's fight model
already gets kills per fight by lead right on real game states** (from 1 Sep, real | today's: 0–2k 1.89 | 1.97, 2–5k 2.43 | 2.38, 5–10k
2.81 | 2.68, 10k+ 2.88 | 2.79).

**Engine-copy test** (`m47_fight_size_test.js`, off = app v57 on 60 of 60; `m47_fight_size_test.json`): no change (40+ kill games 21.0% →
21.6%, kills per fight by lead 2.08 / 2.34 / 2.50 / 2.55 → 2.07 / 2.37 / 2.54 / 2.64, 45+ min 17.5% → 18.3%). **Fails the bar.**

**Diagnostics (same tab):**
- **Kills drawn v kills landed per fight:** the engine draws bigger fights as the lead grows (2.05 → 2.82 kills), but fewer of them land
  (1.90 → 2.40; lost 0.15 at an even lead, 0.42 at 10k+), and follow-up fights lose most (2.68 drawn, 2.17 landed, 9% land none). A kill
  is skipped when the fight's drawn players on one side have nobody alive (`sim-engine.js`, fight loop: `if(!ck.length || !cv.length)
  continue;`); with the losers already down, the drawn victims are often dead. Real fights at a big lead still land their kills.
- **The sim's medium-long games carry more lead in their middle minutes** (mean abs lead at 25–29 min: 33–38 min games 5.1k v real 3.6k,
  38–45 min games 3.8k v 2.7k): stomps that don't close, so they keep fighting big. This is the open-base finishing gap (A + B).

**What follows (for Luke):**
1. **Fix the lost kills:** draw each side's fight players from the players alive at the fight's start (real participant sets are made
   of players who were alive), so a fight's drawn kills can land. A mechanics fix with the same fitted tables; test in an engine copy.
2. **Build A + B** (open-base finishing, passed its test): closes the stomps that drag on, which also takes kills out of long games.
3. Test the two together against the kill-shape bar, then kill participation (step 3).

## Lost-kills fix + A + B, and a pass on the sim (29 Nov; Luke: "Yes, also do a pass on the sim, are games actually performing the way
the sim is meant to, are there bugs or things not working")

**Test** (`m48_kills_finish_test.js`, all off = app v57 on 60 of 60; 72 × 50; `m48_kills_finish_test.json`):

| Measure | v57 | Lost-kills fix | A + B | Fix + A + B | Real |
|---|---|---|---|---|---|
| 45+ / 50+ min | 17.5% / 7.9% | 18.1% / 7.9% | 14.3% / 5.3% | 13.0% / 5.7% | 3–4% |
| Median length | 36.2 | 36.1 | 35.3 | 35.3 | 31.8–33.1 |
| Kills / blue win | 31.1 / 58.7% | 31.0 / 58.2% | 30.7 / 58.6% | 30.6 / 57.8% | 26.3 / 56.9% |
| 40+ kill games | 21.0% | 20.8% | 19.4% | 18.7% | 11% majors, 1% Worlds |
| Kills landed per fight, 0–2k / 10k+ lead | 1.90 / 2.37 | 1.90 / 2.41 | 1.90 / 2.37 | 1.90 / 2.41 | 1.9 / 3.0 (m45) |

- **The lost-kills fix does nothing:** drawing fight players only among the living doesn't change the kills that land. The loss is
  elsewhere (most likely the drawn kill count exceeding the players the losing side has in the fight; not yet measured).
- **No version meets the kill-shape bar.** A + B still passes its own bar.

**Sim audit** (`m49_sim_audit.js` + `m49_objectives.py`; `m49_sim_audit.json`, `m49_objectives.json`; v57, 72 × 50, 3,600 games):
- **Clean:** play-by-play order, one Nexus by the winner at the game's length (1 game capped, no Nexus by design), box score totals,
  no NaN, tower tier order, inhibitors after T3, base rules (m27). Under a strict reading (dead for the whole second) there are no kills by
  dead players, no victims killed twice, no assists by players dead since before the fight (the first reading's counts were the
  play-by-play's whole seconds).
- **Bug 1, monsters before they spawn (78 in 3,600 games):** Baron before 20:00 (7), Baron inside its 6-min respawn (8), dragon / Elder
  inside their respawn (59), Herald before 15:00 (2), dragon before 5:00 (1), grubs before 8:00 (1). Traced: a window's first take time
  comes from the real take-time table, which allows takes before the fight's last kill (real for structures), so a monster that spawned
  at the fight can be "taken" up to ~30 s before it spawned (draft 6, seed 1192423879432: fight 20:08, Baron at 19:40).
- **Bug 2, objectives taken by a team with all 5 dead (in 3,600 games):** lane towers 112, nexus towers 4, inhibitors 9, Elder 2, Baron
  1, dragon 1. Traced to the per-minute draws, which never check players alive: the lane-tower draw (an aced team takes a T1 16 s later),
  the per-minute base push (an aced team takes an inhibitor 2 s after the ace) and the monster taker (an aced team takes the Elder).
- **Objectives per game, sim v real Worlds / majors:** dragons 4.56 v 4.94 / 4.59, heralds 1.00 v 0.99 / 0.98, grubs 3.0 v 3.0 / 2.94
  (fine); towers 12.8 v 12.0 / 11.5, Barons 1.65 v 1.44 / 1.39, **inhibitors 2.29 v 1.55 / 1.61, Elders 0.33 v 0.20 / 0.09 (games with an
  Elder 25% v 18% / 8%), 2+ Barons 53% v 42% / 36%** (mostly the long games).

**Proposed:** fix bugs 1 and 2 as rules (a monster can't be taken before it spawns: the first take time drawn from the part of the
table after the spawn, as v56 did for take order; nothing is taken by a side with nobody alive at that second: the per-minute draws skip
it), then build v58 = A + B + the two fixes, with the full checks. The kill loss gets its own measurement after.

