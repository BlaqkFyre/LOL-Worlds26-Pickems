# Pick'Em Lab — guide for Claude (read this first)

Worlds 2026 Pick'Em Lab: plain HTML/CSS/JS, no build step, no server.
Repo: BlaqkFyre/LOL-Worlds26-Pickems · Live on GitHub Pages · Local master: `C:\Users\Ruth\Documents\GitHub\LOL-Worlds26-Pickems`

If anything here disagrees with what Luke says in the chat, Luke wins — then update this file.

## New-session prompt (for Luke — copy and paste this)

```
I'm continuing work on my Worlds 2026 Pick'Em Lab. Follow CLAUDE.md in this repo: do its start-of-session steps, then wait for what I want to work on.
```

## Start of session (before anything else)

1. Read `SESSION_NOTES.md` (live state + what's next).
2. Read `README.md` and `research/worlds-live-2026.md` down to its "Match-day log" (the log below is history; read it only when a past match day matters). Read others only when the task needs them:
   - Sim engine work → `research/sim-plan.md` (the master copy of the plan; the Claude doc of the same name is only a snapshot), plus `research/backtest-2026.md`. The redesign (from 14 Nov): `research/laning-plan.md` and `research/laning/step1-report.md`.
   - Any research script → `research/lib/README.md` (new scripts use the shared library: config paths, data checks, run records).
   - Code work → the Code map below, then the actual lines you'll change.
   - Draft Game work → `Draft Game/draft-card-game-handoff.md` (the folder copy is the master; follow its master copy rules).
3. Run `git status` and `git log --oneline -8`, and check file mtimes. Another session may have edited files: trust disk, not old notes.
4. Reply with: (a) a table of open tasks (Task | Status/blocker) from `SESSION_NOTES.md`, (b) what's uncommitted, (c) the current cache version (`?v=N` in `index.html`). Then wait.

## NEVER-DO rules (cannot be broken)

**Truth**
1. **Never guess.** No estimates or uncounted numbers stated as fact. If it isn't checked, say "not checked", then check or ask.
2. **Never agree with a premise before checking it**, including Luke's notes, your own notes and search summaries. Read the code or source first.
3. **Never trust a search summary.** Open the actual page and give its URL and date. Real match data (picks, bans, K/D/A, lengths, objectives, POG) only from a source page you opened; cross-check against the Oracle's Elixir file when it has the game.
4. **Never infer an official stat.** If no source publishes it (e.g. Player of the Game), leave it out and flag it for Luke.
5. **Real Worlds data never changes simulated standings.** Every tournament run starts at 0-0. Back-test results are for calibration only.

**Actions**

6. **Never run scripts or commands without Luke's OK**, even read-only ones (the start-of-session `git status`/`git log` is fine). Describe it first and wait.
7. **Plan first for any multi-file change.** Trace ONE concrete example (a real team, player or champion) through each file you'll touch. Write code only after Luke OKs the plan.
8. **Never edit from memory.** Read the exact lines before editing. Confirm a function or variable exists before using it.
9. **Verify in the browser pane in a NEW tab**, never one Luke is using, at desktop and phone width, with the console checked for errors. Close it when done.
10. **Never report something as done without saying how it was checked** ("console clean", "clicked through", "headless test", "not checked").
11. **Fix causes, not pixel nudges.**
12. **Never push without asking.** One OK = one push.

**Working style**

13. **When Luke asks a question, just answer it.** No edits until Luke replies.
14. **Do exactly the step Luke OK'd**, then stop and report.
15. **One-line update at each step** of long work. Stop after 5 failed tries at a check and report what *was* verified.
16. **Never leave things half-done:** stop test servers, remove temp changes, report what's still open.

## Repo rules

- **Cache version:** every change to `js/` or `css/` bumps `?v=N` on ALL 12 tags in `index.html` (11 scripts + `styles.css`), and sets `BUILD_DATE` (d.m.yy) in `js/core.js` to the build day: the app shows `V{N}.{BUILD_DATE}` (`appVer()`, `verTag()`) in the series setup and Champ select headings, the Draft review heading, the game result banner, every series panel and both text exports. The version also goes in the commit title.
- **Gitignored, never commit:** `research/*OraclesElixir*.csv` (78 MB raw data), `research/local/` (gol.gg timelines, held-out sim games, matched award rows; see its README) and `Draft Game/draft-clash-save.json` (autosave). Save new large working data to `research/local/`, not only to a session's scratch folder (scratch folders change each session and Windows can clear them).
- **Odds ceiling:** almost no matchup should sim above about 80% (see `research/backtest-2026.md`).
- **Riot limits:** no Riot logos or artwork, free and non-commercial, keep the `ASSETS.icons` on/off switch in `js/assets.js` working.
- **Imported run files are untrusted:** keep the field-by-field checks described in the README.
- **App data is correct as it stands.** Don't change data or code without a reason Luke has agreed to.
- **`research/build/build_from_oe.py` overwrites app files** (`js/h2h.js`, `js/worlds-live.js`) on every run, even without `--fix`. Run it only on a scratch copy of the repo, with Luke's OK, and compare its output with the current files before anything is copied back. Needs Python 3.9+ and pandas.
- **Research scripts go through `research/lib`** (Luke, 14 Nov): paths and dates from `config.py`, data through `data.py` (it stops on stale or wrong-sized files), outputs through a `Run` record, report tables built from results, never typed. Prove a rebuilt script with `research/lib/compare.py` (old v new results).
- **Work stays in Claude Code sessions.** The earlier claude.ai chats that built the app don't write to this repo any more.

## Notes sessions (display review)

When Luke wants to leave notes on the app ("notes session", "notes window"):
1. Make a temporary `.claude/launch.json` (python `http.server` on port 8765, `--directory` the repo root), start it with `preview_start`, and open the app in a new tab at the page Luke names. For phone width use `resize_window` preset mobile, and tell Luke to pick Mobile in the pane's Viewport menu so it stays after the turn ends.
2. Paste `tools/qol-notes-overlay.js` into that tab with `javascript_tool`. Re-paste it if the page is reloaded (notes survive in localStorage `qol-review-notes`).
3. Tell Luke how it works (Note mode on → click → type → Save; Notes (N) lists them) and wait for "notes are done".
4. Read all notes, look at each spot and its code, then give ONE grouped change list (note → change → files, plus anything that's a bigger job). Build nothing until Luke OKs it.
5. Build the whole batch, one cache bump, check in a new tab (all Worlds mode themes, light mode, desktop and 375 px, console), then clean up: stop the server, close tabs, delete `.claude/launch.json`, clear `qol-review-notes` and any theme settings the test changed from localhost storage.

## Sim engine rules (master plan: `research/sim-plan.md`)

- **The redesign (Luke, 14 Nov; `research/laning-plan.md`, memory `sim-actions-from-data`):** the sim plays out actions between players, champions and teams, driven by pre-draft, draft and in-game factors, not per-minute fitted rates. Every behaviour must be proven by data; Claude sets no behaviour numbers (thin data → find more; data that only leans → ask Luke). Success = actions that reflect real data, with who-wins accuracy kept inside the noise band. **Worlds games and patch 16.20 first** in every test, **day by day at Worlds** (fit on every game before each Worlds day), then 2026 non-Worlds games from 1 Sep as a second check. Built one slice at a time, end to end (laning first). Where this differs from the rules below, this wins.
- **Plan each foundation with Luke before building it** (ratings, draft AI, draft review, the simulator): agree what it shows, what it's built from and how it feeds the rest, with a worked example, then build.
- **No numbers hand-set from the data** (Luke, 6 Nov). The sim is a model fitted to match the data as well as possible, then simulated so games play out like real matches. A fix's parameters are fitted (on training games, so simulated games match real patterns), never read off a real-v-sim ratio and typed in; outcome rates such as "blue takes grubs 63%" should come out of the simulation, not be set.
- **Research before app changes:** research produces reports and fitted tables; the app changes only in an agreed build step (sessions 1–3 then session 4; for the redesign, each slice's port step).
- **New versions go into the app switched ON** (Luke, 24 Nov: "always have new versions in the app - don't turn it off by default unless you ask me"). Keep the old behaviour reachable through a setting (e.g. `kill_credit: "off"`) for replay checks; ask Luke before shipping anything off by default.
- **Count each real game once,** matched by game ID. Once the Oracle's Elixir file covers a day, it is the source of record over `js/worlds-live.js`. Same rule for the NerfPlz patch tables (they already include play-in games).
- **Judge only on held-out games, with two tests** (Luke, 10 Nov). The fixed test keeps its split for the whole of testing (train before 1 Sep, test after, plus Worlds games as they're played). A walk-forward test runs alongside it (for each week from 1 Sep, fit on every earlier game, recent games weighted by a half-life chosen on July–August only, predict that week). Both run at 1,000 sims per game with seeds by game ID (Luke, 12 Nov: at 200 sims the score moved by chance more than the gaps being judged). Every version reports both scores. The new sim ships only if it beats the current one on those games.
- **Few parameters, shrink toward averages.** About 2,800 major-league games supports a simple model, not hundreds of free parameters.
- **Keep every input** (Luke, 12 Nov). A lane or input stays in the model even when its measured effect is small. A version that is marginally better or worse on the tests is acceptable if it adds depth to the sim's results.
- **Ship small tables only.** The raw file stays local; the app gets small JS tables built from it.
- **Seeded randomness:** the same seed must replay the same game.
- **Minor leagues stay out of fitting** (player history and champion pools only, e.g. 369) unless Luke decides otherwise. Tested 14 Nov for champion and matchup data on 16.20: no gain at Worlds, kept out.
- **Scorecard as an artifact:** once the new model exists, each session or match-day update shows Luke the scorecard as an artifact in the chat (not in the app for now).
- **Exclude the file's "WLDs" rows dated before 1 Oct** (17–19 Sep): they are a regional qualifier, not Worlds. Worlds play-ins are 15–18 Oct, Swiss from 23 Oct (the file's dates are UTC, a few hours ahead).
- **The sim is one replaceable part of the app.** Draft, series, tournament, awards and stats screens only read the game record `pack()` stores (see Code map). Keep that shape, or change those readers on purpose.

## Files

| File | What it is |
|---|---|
| `index.html` | Page markup; loads the js/css with `?v=N` |
| `css/styles.css` | Styles (light and dark themes) |
| `js/ui.js` | Theme toggle, Worlds mode, info popover |
| `js/data.js` | Teams, ratings, champion pools, meta, synergy, counters, play-in drafts |
| `js/champions.js` | Pro data for 165 champions (presence, win rates, roles, builds, play-in users) |
| `js/assets.js` | Champion icons (Data Dragon, on/off switch) and team colours |
| `js/worlds-live.js` | Real Worlds 2026 Swiss games (picks, bans, player stats) |
| `js/h2h.js` | Real 2026 head-to-head between the 16 Worlds teams, for Power Rankings |
| `js/pro-matchups.js` | Pro champion matchups and pairs on recent patches (26.15+) and Worlds, for the champion cards; built by `research/build/build_pro_matchups.py` (writes only this file) |
| `js/sim-tables.js` | The data sim's fitted tables (`window.SIM_TABLES`), built by `research/sim4/s4_tables.py`; a `SIM_TABLES.memory` block at the end (role XP, real gaps for the Nexus, structures and kills) is built by `research/memory/build_memory_tables.py`, a `SIM_TABLES.credit` block (kill credit v2) by `research/memory/m9_fit_credit.py`, a `SIM_TABLES.timing` block (early fight count, start seconds, event gaps) by `research/memory/m12_fit_timing.py` and a `SIM_TABLES.push` block (push chain) by `research/memory/m14_push_timing.py` and a `SIM_TABLES.window` block (fight window; since v56 with an `outside` block) by `research/memory/m26_outside_tables.py` (m21 before v56) and a `SIM_TABLES.follow` block (follow-up fights: hazard and kill side) by `research/memory/m39_fight_follow_app.py` and a `SIM_TABLES.open` block (open-base window shift and fight chance, v58) by `research/memory/m42_open_base_fit.py --write-app` and a `SIM_TABLES.nexus_push` block (Nexus push check and kills in a push, v59) by `research/memory/m60_push_tables.py --write-app` and a `SIM_TABLES.vision` block (vision a minute by role and result, v64) by `research/pog/m69_vision_tables.py --write-app`; never hand-edit |
| `js/sim-engine.js` | The data-built game sim (`SIM_ENGINE.Sim`), its inputs from the tables (`inputs`, `v1z`), Player of the Game version C (`pogRating`, `pogChances`) |
| `js/tournament.js` | Tournament engine, stats pool, POG and awards, tournament UI |
| `js/core.js` | Views, tier lists, meta, champ select, draft AI, game simulation (`simGame`) |
| `research/` | Data notes and sources: `worlds-live-2026.md`, `backtest-2026.md` (+ `backtest/`), `pro-meta-findings-2026-10-20.md` |
| `research/sim-plan.md` | **Master copy** of the data-built simulator plan (5 sessions, test targets, risks, open decisions) |
| `research/build/build_from_oe.py` | Rebuilds `js/h2h.js`, `research/model/h2h_2026.json` and the play-in tables in `js/worlds-live.js` from the Oracle's Elixir CSV, and checks the Swiss games (see Repo rules before running) |
| `research/build/ko_rows.py` | Builds new `js/worlds-live.js` game rows from Oracle's Elixir rows (main CSV or a saved copy), printed for pasting in; reproduces the existing quarter-final rows exactly |
| `research/model/` | Tables built from the Oracle's Elixir file (`h2h_2026.json`; sim session 1 results in `model/sim1/`) |
| `research/sim2/`, `research/sim2-report.md` | Sim session 2 scripts, outside-source extracts (lolalytics, gol.gg, Leaguepedia) and notes (start with its README), and the part 1 report. Results in `research/model/sim2/` |
| `research/sim3/`, `research/sim3-report.md` | Sim session 3: the minute-by-minute game-state sim (`s3_sim.py`), gol.gg timeline pull and fits, held-out tests (start with its README). Small tables in `research/model/sim3/`; raw timelines stay local. Comps options and their tests: `research/comps-plan.md` |
| `research/pog/` | Player of the Game and per-game rating research: Leaguepedia award extracts, matching to the file, quick model and percentile ratings (start with its README). Results in `research/model/pog/` |
| `research/sim1/`, `research/sim1-report.md` | Sim session 1 scripts and notes (start with its README; scripts run from a scratch copy, Python + pandas), and the session 1 report with the scorecard |
| `Draft Game/` | Separate pick/ban card game (`index.html`) and its handoff file |
| `tools/qol-notes-overlay.js` | Note-taking overlay for notes sessions (pasted into a browser tab; not loaded by the app) |
| `research/laning-plan.md`, `research/laning/` | The sim redesign's first slice (laning phase as data-proven actions): plan, step 1 scripts (`s5_*.py`), the lolesports feed puller, report with generated tables. Results in `research/model/laning/` |
| `research/memory/` | Game memory measurements (17 Nov): what real games do after a fight, from the whole-game Worlds feed (`research/local/feed_full/`) and gol.gg timelines, and the current sims against them (start with its README; report `game-memory-report.md`). Results in `research/model/memory/` |
| `research/lib/` | Shared research library (start with its README): one config for paths, dates and expected sizes; data loaders with checks; leak-checked splits; run records (`research/runs/`); report tables built from results |
| `SESSION_NOTES.md` | Live state, recent updates, what's next, open decisions. Older blocks: `SESSION_NOTES_ARCHIVE.md` |

## Code map

Scripts load in this order (`index.html`): `ui.js` → `data.js` → `champions.js` → `assets.js` → `worlds-live.js` → `h2h.js` → `pro-matchups.js` → `sim-tables.js` → `sim-engine.js` → `tournament.js` → `core.js`. Everything is global; `core.js` runs last and ends with `loadRun()` then `show(start)`. Views render as template strings into four sections: `#v-tour`, `#v-draft`, `#v-teams`, `#v-role`.

| Area | File | Key names |
|---|---|---|
| Page chrome | `ui.js` | theme toggle, `setWorlds` (Worlds mode themes), ⓘ popover. localStorage keys `lolw26-theme`, `lolw26-worlds` |
| Team and player data | `data.js` | `TEAMS` (per player: name, 3 attributes, top-3 picks `[champ,games,wr]`, KDA, note), `PRES`, `CH` (play-in tier list), `DUOS`, `PARTNERS`, `COMPS` (play-in drafts), `CTR_RAW` (METAsrc counters) |
| Champion data | `champions.js` | `CHAMP_DB` (per champion: `g/w`, `roles`, `p20/rec/sea` [pick%, ban%, win%], `bl` blended presence, `tr`, `fade`, `po`, `so`, `pin`), `CHAMP_ROLE_FALLBACK`, `CHAMP_AP`, `CHAMP_ARCH` |
| Real Worlds games | `worlds-live.js` | `WORLDS_LIVE.games` (rows: `pl` = [role, player, champ, K, D, A, cs, csd15, dmg share, KP], `obj`, `bans`), `pinTeam`/`pin` (play-ins). Built at load: `champ`, `pchamp`, `players`, `mates`, `lane`, `form`. **Form writes straight into `TEAMS` attributes** (±1 per game, ±3 total, clamped 50–99) |
| Head-to-head | `h2h.js` | `H2H_2026.g[A][B] = [wins, losses, [events]]` (real games only) |
| Icons and colours | `assets.js` | `ASSETS.icons` switch, `icon()`, `splashUrl()`, `TEAM_COL`, `REGION_COL`, `regDot()`. Data Dragon cache in localStorage `lolw26-dd` |
| Navigation | `core.js` | `SECTIONS`, `VIEWS`, `show(v)`, `drawNav`. `runCtx()` returns the tournament run only on tournament screens (or a draft started from one), so simulated numbers never show elsewhere |
| Real-data views | `core.js` | `metaView`/`metaTiers`/`synergyView`, `champRoleView`/`champCard`, `roleView`/`playerCard`, `drawPower` (+ H2H matrix), roster grid, `drawCmp` |
| Champion helpers | `core.js` | `metaOf`, `wrOf` (shrunk win rate `adj`), `trendOf`, `proPres` → `basePres` (blends Worlds presence, share = games/(games+60)) → `presOf` (+ `tourPres`), `worldsPool` → `poolOf` (+ `tourPool`), `matchup`, `countersOf`, `SYN`, `ROLEMAP`, `POOL`, `primaryRole` |
| Hover cards | `core.js` | `playerTip`, `teamTip`, `champTip`; touch screens open them as a bottom sheet (`openSheet`). Card matchups and pairs: `counters5` / `beats3` / `pairs5` use `PRO_MU` first (meta champions only via `isMeta`, short records pulled toward 50% by `shrunk`, main roles via `proLane`), then Worlds results, then METAsrc / metabot to fill gaps |
| Draft engine | `core.js` | `SEQ` (20 steps), `DS` (draft state), `scoreFor(c, actor, kind)` (hand-weighted pick/ban score with reasons), `recs()`, `doPick`, `queueAI` (AI picks top 3 at 60/25/15%, 2 s delay), `bestMatch` (typed search), `renderDraft`, `teamPanel`, `nextBest` |
| Draft review | `core.js` | `draftScore`, `analysis()`: "Before draft" = v1 (data sim) or `winP(ov gap / 9)` (classic); "After draft" = 600 runs of `simGame` |
| Data sim (default, v46; game memory v51; kill credit v2 on from v53, `kill_credit: "off"` replays v51; timing fixes v54: `opening`, `event_gap`, `push_chain`, all "off" replays v53; fight window v55: `fight_window`, "off" replays v54; structure rules v56: `structure_rules` (rules at the second a structure falls, outside-window chains), "off" replays v55; follow-up fights v57: `fight_follow` (a fitted chance of a fight every 10 s while one side has more players dead, from minute 14; the fight's dead edge in each kill's side), "off" replays v56; open-base finishing v58: `open_window`, `open_fights`, and take rules `take_rules`, "off" replays v57; Nexus push v59: `nexus_push` (after a won fight with an enemy T3 down, a fitted chance the winners push straight to the Nexus) and `push_kills` (kills inside the push), "off" replays v58; push kills v2 from v61: `push_kills: "v2"` (a push's kills add up to the fit's MU(L)), "v1" replays v59; dragon rift v62: `dragon_rift: "v1"` (the third dragon on is a new element, as in real games), "off" replays v61; push kills get their own "Nexus push" play-by-play line from v62; v64: `fp_alive: "v1"` (a fight's players drawn only among the alive), `push_assists: "v2"` (push kills' assists from the fitted assist model), `vision: "v2"` (vision by role and result, `SIM_TABLES.vision`), each "off" replays v63) | `core.js` + `sim-engine.js` | `simGame(quiet)` → `simGameOld` when `window.SIM_MODE` is `classic` (set by `ui.js`, localStorage `lolw26-sim`); otherwise `dataInputs()` (memo by draft) → `SIM_ENGINE.inputs` → `Sim.run` → `dataGame` (game record, play-by-play, ratings, POG). Quiet runs return `{winner}` only |
| Classic game sim | `core.js` | `simGameOld`: `champMod` → `teamStr` (uses `SIMK`, `STAR`) → `simGame(quiet)` (laning, early objectives, fight loop with `fight`/`push`, Nexus; constants `SIM_SD`, `SIM_GOLD`, `LATE`, `KW`). `runGame` (1500 runs for series odds), `simView` (result screen, gold chart, play-by-play) |
| Box score and POG (classic sim only) | `tournament.js` | `gameStats(g)` adds `g.ps` (K/D/A, dmg share, CS diff, vision, rating `rt`) and `g.pog`; constants `ROLE_DMG`, `ROLE_SHARE`, `DMG_CAP`, `OBJ_W`, `ROLE_ADJ`, `POG_CLOSE`, `LOSER_POG_GAP` |
| **Sim → app boundary** | `tournament.js` | `pack(g)` stores `{blue, red, winner, time, sec, kills, steps, ps[side][role] = {c,k,d,a,kp,dmgS,csd,vis,solo,rt}, pog, dr, ba, g15}`. Series, tournament, stats, awards and import all read this record. `simView` and `analysis` read the sim directly |
| Series mode | `core.js` | `startSeries`, `seriesGame` (loser takes blue), `playSeriesGame`, `seriesPlayers`, `seriesPanel` (shared with tournament Bo3/Bo5). Series export (v54): each game a user plays keeps its `gameText()` in page memory (`saveGameText`; `DS.series.texts`, tournament `GAME_TXT` by run and match, never in the saved run); `seriesText` builds the Markdown (games, scoreboards, MVP, stats, every game's text; AI-simmed games their box score), Copy / Download series buttons (`data-sx`) |
| Tournament | `tournament.js` | `RUN` (localStorage `lolw26-pickems-run-v1`), `DAYS`, `R1_DRAW`, `MODES`, `newRun`, `createSwissRound`, `pairUp`, `createQF`, `drawDay`, `ctrlOf` (who drafts), `blueFor`, `playAIGame` (via `withDS` + `autoStep`), `tourPlay` (300 runs for odds), `recordGame` → `addGameStats` + `settleMatch`, `simToNext`/`advanceDay` |
| Run stats pool | `tournament.js` | `RUN.stats` (`champ`, `pchamp`, `players`, `crole`), `tourPres` (blend weight `BASE_GAMES` = 40), `tourPool`, `tourPlayerLine` |
| Awards and winners | `tournament.js` | `awardsData` (Swiss MVP, Tournament MVP, Finals MVP, All-Tournament team), `winnersView`, `champTeam`, `storylines`, `cupSVG` |
| Run import safety | `tournament.js` | `sanitizeRun` → `cleanGame`: every field type-checked and clamped, standings and stats recomputed from the games |

## Git

- Give Luke a commit title + short summary for each change. Title style: `Thing changed, thing changed (vN)`.
- Commit only when Luke asks. Show `git status`/`git diff` first. New commits, never amend.
- After every commit, ask before pushing. One OK = one push.

## End of session

1. Update `SESSION_NOTES.md`: add a "Session (date)" block under Recent updates (what changed, cache version, commits, how it was checked) and refresh What's next. Keep full blocks for the last 3 sessions only; move older ones to the Session index as one line each.
2. Update `README.md`, the `research/` docs or the Draft Game handoff if what they describe changed.
3. Tell Luke what's uncommitted or unpushed.
