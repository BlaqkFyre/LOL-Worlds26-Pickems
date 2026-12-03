# Nexus push check: plan (1 Dec 2026 AEST)

Luke: "after each fight, check for the conditions that real life fights indicate a nexus push, if true or mostly true then ...", then
"try them all against real data, go with what represents that data best".

## Why

The BLG v DK v58 logs showed open bases left standing for minutes. The measurements (all in `research/model/memory/`):

- **m51:** a real open Nexus stands a median 9 s before it falls. The sim leaves a Nexus open without it falling in 10.9% of games (real 1.0%).
- **m52:** 88% of the sim's stalls open when a window takes the second nexus tower. The window then mostly stops.
- **m53:** the app's window steps match real steps at an open Nexus (Nexus next: real 79%, app 81%). The step model is not the fault.
- **m54:** after a real stop at an open Nexus, the next kill comes in 4 s (median), and the Nexus falls 95% of the time. In the sim it is 26 s and 64%.

So real teams finish in one continuing push, fights included. The sim breaks that push into separate fights 10 s or more apart.

## Options tried (m55, `research/memory/m55_push_check.py`, real games, no sim)

The check is a logistic fit (ridge 1) on the state at the fight's last kill:

- nexus towers down (1, 2) and inhibitors down;
- losers and winners alive;
- seconds until the first and the last loser is back;
- gold lead, v1 and Baron / Elder buff;
- game time (from 25, from 35).

It is trained before 1 Sep and scored on test (from 1 Sep) plus Worlds.

**A, what "a push" is:**

| Label | Nexus within 60 s (push / no push) | Real Nexus kills explained (B0) | Held-out log loss (model v base) | AUC |
|---|---|---|---|---|
| **A1: the Nexus falls in the push chain (events of both sides each within 60 s, fights included)** | **88.6% / 0.0%** | **80.8%** | 0.284 v 0.433 | 0.889 |
| A2: the Nexus falls before the losers are all back | 100% / 11.4% | 79.7% | 0.289 v 0.594 | 0.934 |
| A3: a nexus tower or the Nexus in the winners' window | 94.2% / 16.5% | 77.1% | 0.292 v 0.572 | 0.930 |

**Chosen: A1.** It is the only label where "no push" means no Nexus. A2 and A3 leave 11–17% of their "no" fights ending the game within 60 s, so the sim would need a second model to place those finishes. A1 also explains the most real Nexus kills.

A1's calibration on test plus Worlds, by predicted band (predicted v real):

| Band | Fights | Predicted | Real |
|---|---|---|---|
| 0.2–0.4 | 17 | 0.30 | 0.47 |
| 0.4–0.6 | 29 | 0.51 | 0.55 |
| 0.6–0.8 | 40 | 0.71 | 0.70 |
| 0.8–1.0 | 216 | 0.94 | 0.96 |

**B, when the check runs:**

| Trigger | Fights | Real Nexus kills explained (all; Worlds) |
|---|---|---|
| **B0: an enemy T3 down (the inhibitor may still stand)** | **818** | **80.8%; 80.2%** |
| B1: an enemy inhibitor down | 628 | 71.6%; 71.4% |
| B2: an enemy nexus tower down | 319 | 47.1%; 52.7% |

**Chosen: B0.** B1 misses the pushes where the inhibitor itself falls in the deciding push. B2 has almost no "no push" fights to learn from (AUC 0.68). The other 19% of real Nexus kills come from no won-fight push (B3). They keep today's paths: the base push and outside chains.

**C, a push that fails:** real games have only 18 such fights. After the defenders won the next fight, the attackers took nothing more in the next 60 s (0 of 4), and the defenders' window took an objective 1 of 4 times (34% for any side defending an open base). That is too few to tell the options apart.

**Chosen: keep today's behaviour.** The next fight is drawn as now, and a defenders' win gets a normal window. Both options read the same here (the attackers take nothing more).

## Real pushes (A1, for the build)

- **Seconds from the fight's last kill to the Nexus:** q10 6, q25 9, median 18, q75 39, q90 66.
- **Kills in the push:** 0.82 by the winners and 0.21 by the losers per push (mean); 13% of pushes have a losers' kill.

## Proposed build (step 3, in a test copy first; nothing built yet)

1. After every won fight with an enemy T3 down, draw the push with the fitted chance. The app copy is fitted on games before 10 Nov, as the other app tables.
2. **Push:** the winners take what stands between them and the Nexus (an inhibitor if none is down, the nexus towers), then the Nexus. The times come from real pushes; the kills in the push from real pushes, credited by today's kill code.
3. **No push:** today's window, unchanged.
4. Setting `nexus_push` ships ON; `"off"` replays v58.
5. **Test against v58 (72 Worlds drafts × 50 seeds):**
   - open-Nexus stalls (real 1.0%) and the m54 readings;
   - game length and the 45+ min share;
   - kills, blue win and the rule audit;
   - the fixed and walk-forward who-wins tests.

## Worked example: BLG v DK, series 2 game 2, 27:08

BLG won a 3–0 fight and it was 5v2. Two DK inhibitors were down (23:15, 23:23) and no nexus towers; the first DK player was back in 37 s and the last in 52 s.

Push chance from the B0 coefficients, with a gold lead of about +9k (the 15-minute lead; the 27-minute lead was not checked) and v1 not checked (taken as 0):

| Term | Value |
|---|---|
| intercept | −1.38 |
| 2 inhibitors down (2 × 0.34) | +0.68 |
| 2 losers alive (2 × −1.07) | −2.14 |
| 5 winners alive (5 × 0.50) | +2.51 |
| first loser back in 37 s (3.7 × 0.17) | +0.62 |
| last loser back in 52 s (5.2 × −0.005) | −0.02 |
| +9k lead (9 × 0.13) | +1.21 |
| from 25 min | +0.70 |
| **Total** | **≈ +2.2** |

That is a push chance of about 0.90.

- **Today:** the game ran on to 34:54 after a 6.5-minute window with no Nexus.
- **With the check:** about 9 times in 10, BLG take both nexus towers and the Nexus in one push, at a median 18 s after the last kill (q90 66 s).

## Results so far (1 Dec 2026 AEST)

- **m56 (app-copy fit, `m56_push_app_fit.py`):** the check refitted on all 818 trigger fights before 10 Nov (the timelines end before then, so it is the same games as m55).
- **m56 test copy (`m56_push_test.js`), push with no kills:**
  - stalls 10.9% → 4.1%; 45+ min games 14.3% → 9.0%;
  - but the Nexus fell with 4–5 defenders alive in 37.3% of games.
- **m57 (`m57_nexus_alive_feed.py`):** the Worlds feed's health readings give the real defenders alive at the Nexus: 4 alive 13.2%, 5 alive 5.5% (91 games). m51's death-timer reading had undercounted them (2.2% and 7.7%).
- **m58 (`m58_push_kills.py`):** kills inside 501 real pushes: 0.88 by the attackers and 0.22 by the defenders per push. Poisson fits on log push length, defenders and attackers alive, and defenders back so far.
  - Attackers' kills: held-out deviance 0.53 against 2.47 for the train mean.
  - Defenders' kills: held-out deviance 0.39 against 0.85.
- **m59 test copy (`m59_push_fights_test.js`), push with kills:**
  - defenders alive at the Nexus: 4 alive 17.1%, 5 alive 1.3% (4–5 together 18.4%, against 18.7% in the feed);
  - stalls 4.1%; 45+ min games 9.0%; 27.7 kills per game; 40+ kill games 11.9%; blue win 58.6%;
  - no rule breaks.
  - The copy's kills per push come out lower than real (0.62 / 0.14 against 0.88 / 0.22). Kills with no player alive on one side are dropped, as are kills that would fall after the take.
- **Not run yet:** the fixed and walk-forward who-wins tests.

## v59 build plan (2 Dec 2026 AEST; Luke: "Yes, plan v59"; nothing built yet)

What ships is the m59 test copy's "push + kills", unchanged: the m56 check (A1 / B0) and the m58 kills in the push.

**Files, in order:**

1. **`research/memory/m60_push_tables.py --write-app`** (new; through `research/lib`).
   - It reads the app coefficients already saved in `m56_push_app.json` (check, 14 terms) and `m58_push_kills.json` (attackers' and defenders' kills, 5 terms each). Nothing is refitted.
   - It writes `window.SIM_TABLES.nexus_push = {cutoff, source, check, kills: {att, def}}` at the end of `js/sim-tables.js`, between markers, as m42 does. The name `nexus_push` is used because `SIM_TABLES.push` is already the push chain (m14).
   - **Port check:** the script reads the block back from the file, and every number must equal the JSON.
2. **`js/sim-engine.js`**
   - Two settings, both ON: `nexus_push: "v1"` and `push_kills: "v1"`. With `nexus_push: "off"`, v58 replays exactly. With `push_kills: "off"`, the push has no kills (the m56 copy).
   - It adds `pushRun` (the m59 copy's code, without its research log) before the follow-up fights block.
   - Line 508 changes to: if a push is drawn, `pushRun`, else `fwRun` as today.
   - The kills in a push are credited by the same code as every other kill (box score, gold, respawn, play-by-play). The `pack()` record keeps its shape.
3. **`index.html`:** cache v58 → v59 on all 12 tags.
4. **`research/memory/m60_app_check.js`** (as m50). First a copy of today's engine is saved as `research/local/memory/sim-engine_v58.js`. Then:
   - **Replay:** `nexus_push` "off" = v58, game for game (72 drafts × 20 seeds, default and alt settings). The v57 → v54 fingerprint chain must still hold.
   - **Rules:** m49's strict audit and m27's base rules, both 0.
   - **Shape (72 × 50):**
     - m51 / m54 open-Nexus readings;
     - defenders alive at the Nexus against the feed (m57);
     - length and the 45+ min share;
     - kills and 40+ kill games, kill participation and role kill shares;
     - blue win.
     - The numbers must match the m59 copy's.
   - **Who-wins:** see below.
   - **Luke's games:** BLG v DK series 2 games 1 and 2.
5. **Browser check:** a new tab at desktop and 375 px with the console checked. Click through a game, a Bo5 series with export, and an AI tournament day; this also covers the v58 tournament and series checks still open. Then clean up.
6. **Docs:** CLAUDE.md (the `sim-tables.js` row, the data-sim line), SESSION_NOTES, the memory README (rows m51–m60), and the results here.

**Who-wins: what can be run.** The 1,000-sim held-out who-wins test runs on the research Python sim. That sim has none of v51–v58's rules, so v55–v58 were judged on shape checks and blue win (base-state plan, D4). The proposal for v59 has two parts:

- **(a) Now:** in m60, 1,000 seeds per Worlds draft for v58 and v59. Report the blue win chance per draft (mean and largest change) and the log loss against the real winners for both.
  - This is **not held out**: the app tables include those games.
  - It shows whether the push changes who wins.
  - The noise band at 1,000 sims is about ±1.6 points per draft (SE of 50%). That is a calculation; its run time was not checked.
- **(b) Later, a bigger job:** port v51–v59 into the research sim, then run the held-out fixed and walk-forward tests (next-steps plan, step 4).

**Worked example: BLG v DK, series 2 game 2 (seed 2145851935908542)**, traced through the files above.

| Step | What happens |
|---|---|
| `m60_push_tables.py` | Writes `nexus_push.check.intercept = -1.7996`, and so on, plus `kills.att.intercept = -3.6254` and `kills.def.intercept = -6.6704` |
| `sim-engine.js`, 27:18 | BLG win a fight, with two DK inhibitors down (23:15, 23:23) and both nexus towers standing. The trigger holds (a DK T3 is down) |
| `sim-engine.js`, check | The 14 terms at that second give p = 0.955; the draw says push |
| `sim-engine.js`, push | Nexus tower at 27:21, nexus tower at 27:30, Nexus at 27:39, with 2 kills for BLG and 1 for DK drawn between the takes. BLG win at 27:39 |
| `sim-engine.js`, `nexus_push` off | Line 508 runs `fwRun` as v58, and the game goes to 34:54 |
| `m60_app_check.js` | Checks both games against m59's record (`m59_push_fights_test.json`) |

**Open (not in v59):**

- **Kills per push** are 0.62 / 0.14 in the copy, against 0.88 / 0.22 real. Kills are dropped when no player is alive on one side, or when the kill would land after the take.
- **Nexus with 5 defenders alive:** 1.3% against 5.5% (5 feed games).
- **Death timers** overstate who is dead against the feed (m57). That feeds the check's "seconds until back" terms.
- **Draft Clash** gets none of this (Luke: main sim first).

## v59 built (3 Dec 2026 AEST; Luke: "Yes, build v59"; not committed)

**What changed from the build plan:** who-wins is now tested held out. The research sim is the app's engine (route 2, `research-sim-port-plan.md`), so part (b) above is done, and the not-held-out per-draft check in (a) was dropped. Everything else follows the plan.

- **Tables:** `m60_push_tables.py --write-app` wrote `SIM_TABLES.nexus_push` (check intercept −1.7996, kills att −3.6254, def −6.6704). Port check: all 24 numbers read back equal the JSON. Research blocks (m55 A1/B0 check, m58 research kill fits, train only) at the 1 Sep, 29 Sep and 27 Oct cutoffs (`RESEARCH_CUTOFF`) feed `research/sim4/s4_research_tables.py`.
- **Engine:** `js/sim-engine.js` adds `pushRun` (the m59 copy's code, reading `SIM_TABLES.nexus_push`), the settings `nexus_push` / `push_kills` (both "v1", on), and the push-or-window line. The death log now also records the victim's role. Logged runs return `DI` and `PL` (the push log), and `pack()` is unchanged. v58 engine copy kept at `research/local/memory/sim-engine_v58.js`.
- **Cache:** v59 (12 tags).
- **App check (`m60_app_check.js`, `research/model/memory/m60_app_check.json`):**
  - **Replay:** `nexus_push` "off" = the v58 engine copy = m50's v58 (d62e645f / c961fd3b). The chain to v57 / v56 / v55 / v54 holds.
  - **Rules and shape:** for v58, the push without kills, and v59, these equal m59's test copy exactly. 0 rule breaks.
  - **v59 v v58:** 45+ min 9.0% v 14.3%; kills 27.7 v 30.7; blue win 58.6% v 58.7%; Nexus with 5 defenders alive 1.3%.
  - **BLG v DK game 2:** BLG take both nexus towers and the Nexus by 27:39 (v58 34:54).

**Held-out who-wins, 1,000 sims a game:**

| Log loss | From 1 Sep (321) | Worlds (94) | Knockouts (21) |
|---|---|---|---|
| v1 | 0.6348 | 0.6173 | 0.5224 |
| Fixed test: v58 · **v59** | 0.6275 · **0.6280** | 0.6076 · **0.6076** | — |
| Walk-forward: v58 · **v59** | 0.6241 · **0.6248** | 0.6055 · **0.6051** | 0.5320 · **0.5360** |
| v59 minus v58 per game, fixed (SE) | +0.0005 (0.0014) | −0.0001 (0.0030) | — |
| v59 minus v58 per game, walk-forward (SE) | +0.0007 (0.0014) | −0.0004 (0.0026) | +0.0041 (0.0039) |

- **Gains:** fixed v59 1.554 (v58 1.487); walk-forward weekly 1.39–1.64.
- **Reruns:** v46 and v58 reran exactly in both tests.
- **Verdict:** level with v58 everywhere, inside one SE.
- **Page check:**
  - a full AI Worlds run (80 games, records complete);
  - a BLG v DK Bo5 through Champ Select, with export;
  - desktop and 375 px, console clean.
  - At 375 px the winners panel overflows (roster grid). This predates v59 and is not fixed.

## v61: push kills v2, the MU(0) fix (3 Dec 2026 AEST; Luke: "Yes, plan it", "yes build"; not committed)

**Why (m61, `m61_push_kills_check.js`):** a bookkeeping copy of the v59 engine (replays it exactly, 162e755) logged every push in 72 Worlds drafts x 50 seeds (3,221 pushes). The attackers' gap to real (0.617 v 0.882 per push) splits into:
- **MU(0) never drawn: 0.159.** The first stretch drew MU(b) − MU(0), so a push's kills summed to MU(L) − MU(0), not the fit's MU(L). The loss grows with defenders alive at t1 (0.40 a push with 4 alive).
- **The sim's push inputs: 0.108.** The fit gives the sim's own pushes 0.774, not 0.882 (push length or returners; not checked which).
- **Drops: 0.03** (no victim alive); none moved past a take.
- Defenders: 0.141 v 0.222, of which MU(0) 0.018 and the inputs 0.054.

**Change:** `js/sim-engine.js` `push_kills: "v2"` (on): the first stretch draws MU(b), so a push's kills add up to MU(L). "v1" replays v59, "off" pushes with no kills. Nothing refitted; no table changed.

**App check (`m62_push_kills_app_check.js`, `research/model/memory/m62_push_kills_app_check.json`):**
- **Replay:** `push_kills` "v1" = m60's v59 (162e755 / 55fdd133); `nexus_push` "off" = v58 (d62e645f / c961fd3b). v59's rules and shape equal m59's test copy exactly. 0 rule breaks in v61.
- **v61 v v59:** attackers' kills per push 0.744 v 0.617 (real 0.882); defenders' 0.159 v 0.141 (real 0.222); attackers' 0/1/2/3+ 0.608 / 0.209 / 0.089 / 0.095 (real 0.703 / 0.072 / 0.074 / 0.152). The fit's MU(L) not drawn: 0 (was 0.159).
- **Games:** kills 27.83 v 27.70; 45+ min 8.9% v 9.0%; blue win 58.6% both.
- **Defenders alive at the Nexus, 4–5:** 15.1% v 18.4% (feed 18.7%). The extra kills take v61 below the feed.
- **Luke's BLG v DK games 1 and 2:** the same in v61 as v59 (game 2's push draws 2–1 again).

**Held-out who-wins, 1,000 sims a game:**
- **Calibration:** v61 gives v59's round-by-round history exactly (gain 1.554).
- **Fixed test:** v59 reproduced its saved scores; v61 equal to it (from 1 Sep 0.6280, Worlds 0.6076; paired v61 − v59 0.0000). 2 of 321 games differ, by one sim in 1,000.
- **Walk-forward:** v59 reproduced its saved scores; v61 from 1 Sep 0.6247 (v59 0.6248), Worlds 0.6049 (0.6051), knockouts 0.5360 (0.5360); paired v61 − v59 −0.0001 (SE 0.0001).
- **Why it can't move:** every push ends at the Nexus, so the kills inside it change the box score, not the winner.

**Still open:** the input gap (0.108 / 0.054), kill timing (sim median 0.63 of the push v 0.75 real) and the 3+ tail (the Poisson's shape was never checked on real pushes).

## v62: push kills on their own line, dragon rift rule (3 Dec 2026 AEST; Luke: "research 1 2 3 and fix what you can"; not committed)

From Luke's AL v HLE Bo3 export (v60):
1. **A player killed twice in one fight line (G1 37:38).** Push kills carry the fight's id (`f: fid - 1`), so the play-by-play listed and scored them inside the fight before the push. **Fixed in the display** (`js/core.js` `dataGame`): a fight's own kills are the first b + r of its record; the rest get a "Nexus push, kills ..." line at their own time. The engine is unchanged (no fingerprint moves). Checked: 300 games of one draft, 58 push lines, no fight line with a player killed twice; across 39,875 deaths in 1,440 games nobody dies before respawning (the push lines that kill a player twice are real respawns inside a long push).
2. **Takes far apart within seconds (G3: top and mid inhibitor towers 4 s apart, Baron 6 s later).** Measured, not fixed (`m64_take_gaps.py` / `m64_take_gaps_sim.js`):
   - Real games do this more than it looked: base structures in two lanes fall a median 6 s apart (38% under 5 s); the next tower in a lane falls under 10 s after the last 55% of the time; 4 of 25 base > Baron pairs are under 10 s.
   - Where the sim is off: Baron > base falls under 10 s 27% of the time v 6% real (median 20 s v 33 s); Baron > outer tower 22% v 7%; base > Baron happens 0.18 a game v 0.04 real; an inhibitor to a nexus tower under 5 s 25% v 6%; two nexus towers median 7 s v 4 s. The take times come from one table per objective (`take_q`, by players-alive edge), not by what was taken just before.
   - Fix (not built): fit the take-time quantiles by the previous take's class as well (the pairs above), from the same timelines, then replay and test as usual.
3. **Dragon elements broke the rift rule.** Real games (`m63_dragon_rift.py`, Oracle's Elixir): the third dragon is a new element and every later one matches it in 2,709 of 2,713 major-league games with 3+ dragons (Worlds 98 of 98). The engine drew the rift element from all six (v61: 895 of 1,382 games fit). **Fixed:** `dragon_rift: "v1"` (on) draws it from the four not yet seen, by the same first-two shares (real rift shares are near even, 0.159–0.171); "off" replays v61. The element has no effect on play in this sim, so v62's play equals v61's apart from dragon labels (1,440 of 1,440 games: same winner, length, kills, box score, every other step); the who-wins tests were not rerun for that reason. Record: `research/model/memory/m65_v62_check.json`.
