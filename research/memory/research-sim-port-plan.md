# Who-wins test for the app sim: port plan (2 Dec 2026 AEST; nothing built)

Luke: "Port research sim first" (before v59). Goal: the 1,000-sim held-out who-wins tests (fixed, then walk-forward) for v58 and the
v59 push, which today can't run because the research sim (`research/sim3/s3_sim.py`) has none of v47–v58's rules.

## What was checked (2 Dec)

- **The two sims were the same game on 13 Nov.** `research/sim4/port_exact.py` runs the Python sim with the JS random generator, draw
  for draw, and the JS engine played the same games (`port_check.html?exact=1`, results in `research/local/sim4/port_exact*.json`).
- **Since then, only the JS engine grew.** It now reads 20 settings. v51–v58 alone (game memory, kill credit v2, timing, fight window,
  structure rules, follow-up fights, open-base finishing, take rules) are about 400 dense JS lines, plus the v59 push.
- **The JS engine takes a small input per game** (`x = {z, ll_m0, ll_e0, siege_d, obj_d, skirm_d, ...}`, `js/sim-engine.js:730`).
  `research/sim4/port_ref.py` already builds that input for any game in the file, exactly as `s3_test.py` does, and `port_check.html`
  already runs the JS engine on it with Python's tables. So the JS engine can play held-out games from any league, not only Worlds teams.
- **Research copies (fitted before 1 Sep) of the app's tables:**

| `SIM_TABLES` block | Writer | Research copy before 1 Sep |
|---|---|---|
| top level (`P`, `cal`) | `s4_tables.py` | `params3.json` and the sim3 fit folder (before 1 Sep); calibration needs redoing (see step 3) |
| `memory` | `build_memory_tables.py` | already before 1 Sep (its source line says so) |
| `credit` | `m9_fit_credit.py` | yes ("research copy (fitted before 1 Sep)") |
| `timing` | `m12_fit_timing.py` | yes |
| `push` (push chain) | `m14_push_timing.py` | **no**: app copy only; its train set is already built (line 85), so it is a few lines |
| `window` (+ `outside`) | `m26_outside_tables.py` | yes (m21 / m26 research copies) |
| `follow` | `m39_fight_follow_app.py` | yes |
| `open` | `m42_open_base_fit.py` | yes |
| `nexus_push` (v59) | m55 / m58 | yes (m55's B0 / A1 train coefficients, m58's research coefficients) |

Not checked yet: whether each research copy is saved in the exact shape the engine reads (some results files keep only coefficients and
scores for the research copy). Step 1 lists it block by block.

## Two routes

**Route 1: port v47–v59 into the Python sim.** Every rule rewritten in `s3_sim.py`, then proven draw for draw with `port_exact.py`
(each setting off must still replay the 13 Nov games). Then `s3_test.py` and `s3_walkforward.py` run as before (multi-process).
- For: the existing test and walk-forward drivers unchanged.
- Against: a second copy of every rule, kept in step with the app forever; a long draw-for-draw proof (the 13 Nov port, Python to JS, was most of a session's
  work); any slip is a test of a sim the app doesn't run.

**Route 2 (my pick): the JS engine becomes the research sim.** A test page plays held-out games through `js/sim-engine.js` itself, with
research copies of the tables swapped into `window.SIM_TABLES`.
- For: the test judges the code the app ships, with no second copy; the inputs and the page already exist (`port_ref.py`,
  `port_check.html`); the 13 Nov proof ties it to every earlier Python score.
- Against: the browser runs on one thread. **Speed not checked**: step 0 measures it before anything else. Walk-forward needs every
  table refitted each week either way.

## Route 2 steps

0. **Speed:** time 1 held-out draft × 1,000 seeds on v58 in the browser pane (one short run). From it, the time for the fixed test
   (304 games from 1 Sep + the Worlds games, × 1,000, × each version).
1. **Research tables file** (`research/sim4/s4_research_tables.py`, through `research/lib`): writes `research/local/sim4/sim-tables-research.js`
   (same blocks as `js/sim-tables.js`, every one fitted before 1 Sep). Adds the research copy to `m14_push_timing.py` (saved, not written to
   the app). Check: each block has the same keys and shapes as the app's.
2. **Inputs:** `port_ref.py`'s input builder run on every held-out game (from 1 Sep and Worlds), seeds by game ID, written to
   `research/local/sim4/heldout_inputs.json`.
3. **Calibration:** `s3_test.py` step B fits the gain (v1 strength → event chances, slope 1 on training games). The rules since v51
   change how strength turns into wins, so the gain is refitted on training games with the JS engine, the same way, per version tested.
   (The app's `cal.default` gain is from 13 Nov, before those rules.)
4. **Fixed test page** (`research/sim4/whowins.html`): 1,000 seeded sims a game for: v46 settings (every new setting off: must match the
   13 Nov Python scores within the noise band, 0.6013–0.6069 at Worlds; not draw for draw, see step 3), v58, v59 push. Scores as `s3_test.py`: log loss, Brier, favourite, calibration bands,
   from 1 Sep and Worlds, with v1 and the noise band beside them. Results to `research/model/sim4/whowins_fixed.json`.
5. **Walk-forward** (after Luke sees step 4): each week from 1 Sep, every table refitted on earlier games (the memory scripts get a
   `--cutoff`), then the page. Size it from steps 0 and 1 before starting.
6. **v59:** ships only if it isn't worse than v58 on both tests (noise band), as the plan rule says.

## Step 0 result (2 Dec 2026 AEST)

Browser pane, local server, app tables (speed only; tables don't change the step count much), one thread, pane hidden:
- IG v GEN (Worlds game 1), 1,000 seeds, quiet runs: v58 0.97–1.15 ms a game (two runs); with play-by-play 1.0 ms; every setting since
  v51 off 0.64 ms.
- All 72 Worlds drafts × 100 seeds, v58 quiet: 7,200 games in 6.3 s, 0.88 ms a game.
- So 1,000 sims a game cost about 0.9 s a held-out game per version: about 6 min per version for ~400 held-out games (304 from 1 Sep and
  94 Worlds were the 12 Nov counts; today's count is set in step 2). The machine has 4 cores; Web Workers could split it, not needed yet.
- Not timed: calibration (step 3), whose number of runs depends on how many gains are tried.

## Step 1 audit: where each block's before-1-Sep copy is (2 Dec 2026 AEST)

| Block | Before-1-Sep source on disk | State |
|---|---|---|
| `P` | `research/local/sim4/spread/params/` (params3, fighttypes, earlykills, participants, firstdragon; same bytes as `ek.zip`'s `ek/params/`) + `research/local/sim3/ll_fit2/lanelevel_fit.json` (the 13 Nov Worlds runs' `S3_LL_DIR`) | saved |
| `cal` | `ek.zip` `ek/w_fp_fdt/test3_results.json` (the v46 option set; gain 1.563, fight_eps 1.0; Worlds 0.6041) | saved; refitted in step 3 |
| `memory` | the app block itself (before 1 Sep) | saved |
| `credit` | `m9_fit_credit.json`: research kill side (steps) and assists (v2) | saved from 2 Dec: "research block (app shape)" (rerun `20261202T042510Z`; every earlier result identical) |
| `timing` | `m12_fit_timing.json` research: count "new", start seconds and gaps (training games) | saved |
| `push` | `m14_push_timing.json` "training tables (before 1 Sep)" | saved (no m14 change needed) |
| `window` + `outside` | `m26_outside_tables.json` research: stage 1 / 2, take times, outside, base push and monsters without windows and outside chains | saved |
| `follow` | hazard: `m37_fight_follow.json` F1 "coef A" (fit before 1 Sep, the shipped form); kill side and count: `m39` research | saved |
| `open` | `m42_open_base_fit.json` research B coef (hazard) | saved from 2 Dec: "research block (app shape)" (rerun `20261202T044116Z`; every earlier result identical). Its shifts are much smaller than the app's (enemy alive −0.09 v −0.41): CV chose the ridge on 201 training steps |
| `nexus_push` (v59) | `m55` A1 "check, trigger B0" coef; `m58` research coef | saved |

To fill the two gaps: m9 and m42 also save their research block in the app's shape (no fit changes), then run again
(run records: m9 98 s, m42 915 s). m9 also rewrites `SIM_TABLES.credit` and `app_params` from the same data; `git diff` must show
`js/` unchanged.

## Step 1 result (2 Dec 2026 AEST)

- m12 also saves its research block now (rerun `20261202T045114Z`, every earlier result identical; `js/` restored, block identical).
- `research/sim4/s4_research_tables.py` (run `20261202T045121Z`) writes `research/local/sim4/sim-tables-research.js` and
  `research/model/sim4/research_tables_check.json`.
- Shape check against the app: memory, credit, timing, push, follow, open and cal: no differences. Every block but memory differs in
  value (as it should). Differences found, all handled by the engine or not read:
  - `window`: no Elder monster fit before 1 Sep (top level and outside) → the engine uses `P.monsters.elder` (present); 3 take-time
    cells under 20 takes (dragon even or behind, Elder ahead 3+, Herald ahead 3+) → the engine falls back to pooled / all.
  - `P`: `gold_feedback_within`, `taker_within`, `endings` (research options not ported, line 7 of the engine); one early fight-size
    cell (small fights of 3 kills at 5–9 min: none before 1 Sep, so its chance is 0); extra score fields (only in research).
  - Left out on purpose: v1, players, champions, history, POG (inputs come from Python).
- Load check (browser, new tab, 72 Worlds drafts × 20 seeds, inputs from the app's tables, so not a score): no errors, no empty records,
  console clean. v58 settings: blue 58.4%, median 35.8 min, 45+ 15.6%, 32.0 kills (app tables: 58.3%, 35.4, 13.6%, 30.6); every
  setting since v51 off: 57.2%, 33.8, 8.1%, 27.8 (app tables: 58.7%, 33.8, 6.8%, 27.0).

## Step 2 result (2 Dec 2026 AEST)

`research/sim4/s4_heldout_inputs.py` (run `20261202T045642Z`, 8 s) writes `research/local/sim4/heldout_inputs.json` (1.2 MB) and
`research/model/sim4/heldout_inputs_check.json`. Inputs are built as `s3_test.py` built them for the 13 Nov runs (same files).
- 2,588 games with inputs; 321 held out from 1 Sep (Worlds 94, LCS 70, CBLOL 64, LCK 33, LEC 31, LPL 26, LCP 3; real blue win 58.3%);
  the 300-game calibration sample as `s3_test.py` draws it. Worlds games run 15 Oct to 9 Nov (none of the September qualifier).
- The 12 games in each of the four 13 Nov port-check input files match exactly (largest difference 0.0, winners the same).
- Seeds by game ID as `s3_test.py` (1 + crc32(ID) × 10,000 + j). **Corrected in step 3:** this does not replay the 13 Nov Python
  games, because `s3_test.py` draws with numpy's generator (only `port_exact.py` swaps in the JS one). v46 can only match the 13 Nov
  scores within noise.
- Not in the held-out set: games after the 10 Nov features file (the final), as in every test so far.

## Step 3 result (2 Dec 2026 AEST)

`research/sim4/s4_calibrate.js` (`s3_test.py` step B in the JS engine; results `research/model/sim4/js_calibration.json`):
- **v46 settings gain 1.601** (13 Nov Python, same options: 1.563; its last five rounds ranged 1.50–1.60). **v58 gain 1.487.**
  32 s and 57 s in the browser.
- Round 0 is not the 13 Nov round 0 (slope 0.624 v 0.693). Traced: the engine with every setting since v51 off plays the 13 Nov
  port-check games exactly (4,800 of 4,800, Python run with the JS generator); the research blocks, P and cal give the same games as
  the 13 Nov port-check ones (200 of 200 each). The cause is the generator: `s3_test.py` used numpy's, so the same seeds draw different
  games. The plan's "draw for draw" claim was wrong and is corrected above; the v46 check in step 4 is within the noise band.
- v59: calibrated when its code is in the engine (it isn't yet).

## Step 4 result: fixed test (2 Dec 2026 AEST)

`research/sim4/s4_whowins.js` (browser, new tab, 1,000 sims a game, seeds by game ID, 450 s; console clean); results
`research/model/sim4/whowins_fixed.json`. Log loss (lower is better):

| | From 1 Sep (321) | Worlds (94) | Not Worlds (227) |
|---|---|---|---|
| v1 (pre-game model) | 0.6348 | 0.6173 | 0.6420 |
| v46 settings, JS (gain 1.601) | 0.6277 | 0.6057 | 0.6369 |
| **v58, JS (gain 1.487)** | **0.6275** | **0.6076** | **0.6357** |
| v58 minus v46, per game (paired; SE) | −0.0003 (0.0024) | +0.0020 (0.0041) | −0.0012 (0.0030) |

- **The page is proven:** v46 settings at Worlds 0.6057 v the 13 Nov Python 0.6041, inside that day's noise band (0.6013–0.6069).
- **v58 is level with v46** on both sets (every difference well inside one standard error) and beats v1 on both. Favourite picked
  right: v58 64.5% v v46 63.2% from 1 Sep, both 64.9% at Worlds.
- Not compared: the 13 Nov full Python test for v46's exact options was never run (only Worlds), so the from-1-Sep v46 figure has no
  Python twin.

## Step 5 plan: walk-forward (2 Dec 2026 AEST; Luke: "Walk-forward first"; nothing built)

**The rule (Luke, 10 Nov):** for each week from 1 Sep, fit on every earlier game (half-lives chosen on July–August), predict that
week, at 1,000 sims a game with seeds by game ID; score all weeks together.

**Already on disk (checked):** `research/local/sim3/wf_hl.zip` holds the 11 Nov–12 Nov walk-forward: 11 weeks (1 Sep … 10 Nov), each
with its own fit folder (lanes, draft styles, events, rates, fight types, targets, params, lane-level fit and features, with Luke's
half-lives 120 / 60 days) and the Python scores. Its best version then (`typed_pf_ll`, 12 Nov): **0.6259 from 1 Sep, 0.6074 Worlds**
(v1 0.6348 / 0.6173). Those fit folders give each week's game inputs and most of `P`.

**What each week still needs for v46 / v58 in the JS engine:**

| Part | Script (cutoff support) | Cost per week (from run records; both copies where the script fits two) |
|---|---|---|
| fight types with the early-window tables | `s3_fighttypes.py` (S3_CUTOFF) | not timed; the 12 Nov week folders predate the early tables |
| fight players, first-dragon taker | `s4_participants.py`, `s4_firstdragon.py` (S3_CUTOFF) | not timed (small fits) |
| kill credit, timing, push chain | m9, m12, m14 (fixed at config.SPLIT: need a cutoff argument) | 88 s, 41 s, 25 s |
| fight window (top level) | m21 | **4,259 s** |
| outside chains, base push, monsters | m26 | 918 s |
| follow-up fights | m37 (hazard), m39 (kill side) | 632 s, 926 s |
| open-base finishing | m42 | 915 s |
| v59 push (check, kills) | m55, m58 | 439 s, 402 s |
| tables file, inputs, calibration, test | s4_research_tables, s4_heldout_inputs, s4_calibrate.js, s4_whowins.js (per week) | about 2 min (calibration) + that week's games |

Memory fits come to about 8,600 s (2.4 h) per cutoff as the scripts run today (research and app copies both). A cutoff-only mode
(one copy) would roughly halve that (not measured). 11 weeks: about 13–26 h of fitting, run in the background, restartable by week.

**Options:**
- **A. Strict (the rule as written):** every table refit each week. 13–26 h of fitting; edits to 10 memory scripts (a `--cutoff`
  argument that fits one copy and saves its block in the app's shape).
- **B. Weekly for the main tables, every 4 weeks for the memory blocks:** `P`, inputs and calibration each week; the memory blocks
  at 1 Sep (saved), 29 Sep, 27 Oct (each week uses the latest before it). Same script edits, about a fifth of the fitting (3–5 h).
  Departs from the rule for the memory blocks only.
- **C. Main tables weekly, memory blocks fixed at 1 Sep:** no memory script edits; about 1 h. Tests the new rules only as fitted
  on pre-Sep games.

My pick: **B**, then A's missing cutoffs only if B's scores sit close to the line. Versions: v46 settings and v58 (v59 once built).

## Step 5 result: walk-forward, option B (2 Dec 2026 AEST)

Built: `RESEARCH_CUTOFF` in `research/lib/config.py` (memory fits at any cutoff to `research/local/wf_memory/<cutoff>/`, app copies and
`js/` writes skipped; 1 Sep check: bmt, m9, m12, m14 identical to the saved research results); `research/local/wf_memory/run_memory.sh`
(29 Sep and 27 Oct, all 11 fits, run records in `research/runs/`); `research/local/sim3/wf_hl/run_p.sh` (fight types with early tables,
fight players, first-dragon taker for each week); week modes in `s4_research_tables.py` and `s4_heldout_inputs.py`; `s4_walkforward.js`.
m9 fix on the way: its replay report skips a split with no fights (none after 27 Oct outside Worlds). Results:
`research/model/sim4/whowins_walkforward.json`. 321 games (the 12 Nov walk-forward's set), 1,000 sims, console clean.

| Log loss | From 1 Sep (321) | Worlds (94) | Knockouts (21) | Not Worlds (227) |
|---|---|---|---|---|
| v1 | 0.6348 | 0.6173 | 0.5224 | 0.6420 |
| 12 Nov Python walk-forward (typed_pf_ll) | 0.6259 | 0.6074 | 0.5291 | — |
| v46 settings, JS | 0.6258 | 0.6050 | 0.5468 | 0.6344 |
| **v58, JS** | **0.6241** | **0.6055** | **0.5320** | **0.6317** |
| v58 minus v46, per game (SE) | −0.0018 (0.0028) | +0.0005 (0.0050) | −0.0148 (0.0105) | −0.0027 (0.0034) |

- Weekly gains: v46 1.43–1.64, v58 1.31–1.51.
- v58 is level with v46 (inside one SE everywhere) and beats v1 from 1 Sep and at Worlds; both trail v1 on the 21 knockout games
  (as the 12 Nov Python walk-forward did).

## v59 through both tests (3 Dec 2026 AEST)

v59 adds the Nexus push (`research/memory/nexus-push-plan.md`). Its research block comes from `m60_push_tables.py` at each memory cutoff, and the three scripts now run v46, v58 (`nexus_push` "off") and v59. v46 and v58 reran exactly in both tests.

| Log loss | From 1 Sep | Worlds | Knockouts | Not Worlds |
|---|---|---|---|---|
| Fixed: v58 · v59 | 0.6275 · 0.6280 | 0.6076 · 0.6076 | — | 0.6357 · 0.6364 |
| Walk-forward: v58 · v59 | 0.6241 · 0.6248 | 0.6055 · 0.6051 | 0.5320 · 0.5360 | 0.6317 · 0.6329 |
| v59 minus v58, walk-forward (SE) | +0.0007 (0.0014) | −0.0004 (0.0026) | +0.0041 (0.0039) | +0.0012 (0.0017) |

## Worked example: Worlds, Gen.G v BLG (any held-out game; checked game picked in step 2)

- Step 2 builds its `x` from the file as of the game's day (v1 `z`, lane m0 / e0, draft styles).
- Step 4 plays it 1,000 times per version with seeds from its game ID: v46 settings → the same blue-win share as the 13 Nov Python run
  of that game (within the noise band); v58 and v59 → their shares.
- Its log loss term is −log(share of the real winner); all games together give each version's score.

## Open questions for Luke

- Route 1 or route 2.
- The walk-forward: after the fixed test, or only if the fixed test is close.
