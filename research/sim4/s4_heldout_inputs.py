"""Per-game inputs for the JS who-wins test (2 Dec 2026 AEST; research/memory/research-sim-port-plan.md, step 2; Luke: "Yes, step 2").
Builds each game's x for SIM_ENGINE.Sim.run exactly as research/sim3/s3_test.py's prep() does with options "typed,pf,ll" (the inputs
of the 13 Nov runs, research/local/sim4/ek.zip run_fdt.sh / run_full.sh: lanes3_features.csv and comp3_games.csv from out_11nov,
lane-level version 2 from ll_fit2, v1_games.csv), plus what the test needs around it:
  games      every game with full inputs: x (z, skill_gap, cg15, draft styles, ll_m0, ll_e0), day, league, real blue win y, v1's p_v1
  test       held-out games: day from the cutoff (1 Sep) and a known winner (s3_test.py's list; Worlds = league WLDs)
  train300   the calibration sample: s3_test.py's 300 training games (numpy default_rng(7), same list order), for step 3
  seed_base  held-out seeds by game ID as s3_test.py: 1 + crc32(game ID) x 10,000, then + j for sim j (the same seeds do not give
             the 13 Nov Python games: s3_test.py drew with numpy's generator, the JS engine with its own; see js_calibration.json)
Check: the 12 games in each saved port-check input file (research/local/sim4/port_ref*.json, built by port_ref.py from the same
code) must match to 1e-9; the counts must be 321 held-out games with 94 at Worlds (the 13 Nov full and short tests).
Output: research/local/sim4/heldout_inputs.json (git-ignored) and a summary in research/model/sim4/heldout_inputs_check.json.
--week <date> (2 Dec 2026 AEST; walk-forward option B, research-sim-port-plan.md step 5): one walk-forward week as s3_walkforward.py ran
  s3_test.py (S3_CUTOFF = the week, S3_TEST_END = a week later): inputs from that week's fit folder (research/local/sim3/wf_hl/<week>/fit:
  lanes3_features, comp3_games, lane-level features), test = that week's games, train300 = 300 games before the week (same draw).
  Output: research/local/sim4/wf/<week>/inputs.json (git-ignored); no count or port-check checks (they belong to the fixed test).
usage (repo root): python -I research/sim4/s4_heldout_inputs.py [--week 2026-09-08]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json, zlib
import numpy as np, pandas as pd
from lib import config
from lib.runlog import Run

L3 = config.R / "local" / "sim3"; L4 = config.R / "local" / "sim4"
FE = L3 / "out_11nov" / "lanes3_features.csv"; CO = L3 / "out_11nov" / "comp3_games.csv"; LLD = L3 / "ll_fit2"
V1 = config.MODEL_DIR / "sim2" / "v1_games.csv"; CUT = config.SPLIT; ROLES = config.ROLES
REFS = sorted(L4.glob("port_ref*.json"))
OUT_J = L4 / "heldout_inputs.json"; OUT_C = config.MODEL_DIR / "sim4" / "heldout_inputs_check.json"
WEEK = sys.argv[sys.argv.index("--week") + 1] if "--week" in sys.argv else None; END = None
if WEEK:
    WF = L3 / "wf_hl" / WEEK / "fit"; FE = WF / "lanes3_features.csv"; CO = WF / "comp3_games.csv"; LLD = WF; CUT = WEEK; REFS = []
    END = (pd.Timestamp(WEEK) + pd.Timedelta(days=7)).strftime("%Y-%m-%d")
    OUT_J = L4 / "wf" / WEEK / "inputs.json"; OUT_C = L4 / "wf" / WEEK / "inputs_check.json"
XKEYS = ("z", "skill_gap", "cg15", "siege_d", "obj_d", "skirm_d", "pace_s", "siege_s", "obj_s", "ll_m0", "ll_e0")

def build():
    """s3_test.py prep(), the inputs part, line for line (options typed,pf,ll)"""
    fe = pd.read_csv(FE); G = {}
    for gid, d in fe.groupby("gameid"):
        d = d.set_index("position").reindex(ROLES)
        if d.z_v1.isna().any(): continue
        G[gid] = {"z": float(d.z_v1.iloc[0]), "skill_gap": d.skill_gap.fillna(0).tolist(), "cg15": d.cg15.fillna(0).tolist(),
                  "day": d.day.iloc[0], "league": d.league.iloc[0]}
    v1 = pd.read_csv(V1).set_index("gameid"); comp = pd.read_csv(CO).set_index("gameid")
    for g in G:
        c = comp.loc[g] if g in comp.index else None
        G[g].update({"siege_d": float(c.siege_blue - c.siege_red) if c is not None else 0.0, "obj_d": float(c.objectives_blue - c.objectives_red) if c is not None else 0.0,
                     "skirm_d": float(c.skirmish_blue - c.skirmish_red) if c is not None else 0.0, "pace_s": float(c.pace_blue + c.pace_red) if c is not None else 0.0,
                     "siege_s": float(c.siege_blue + c.siege_red) if c is not None else 0.0, "obj_s": float(c.objectives_blue + c.objectives_red) if c is not None else 0.0})
    m0 = pd.read_csv(LLD / "lanelevel_features.csv").set_index("gameid")
    e0c = [f"e0_{r}" if f"e0_{r}" in m0.columns else f"m0_{r}" for r in ROLES]
    G = {g: dict(v, ll_m0=m0.loc[g, [f"m0_{r}" for r in ROLES]].tolist(), ll_e0=m0.loc[g, e0c].tolist()) for g, v in G.items() if g in m0.index}
    for g in G: G[g]["y"] = int(v1.blue_win.get(g, -1)); G[g]["p_v1"] = float(v1.p_v1.get(g, np.nan))
    return G

def main():
    with Run("sim4_heldout_inputs", params={"cutoff": CUT, "test_end": END, "options": "typed,pf,ll"}, inputs=[FE, CO, LLD / "lanelevel_features.csv", V1, *REFS]) as run:
        G = build()
        train = sorted(g for g in G if G[g]["day"] < CUT and G[g]["y"] >= 0)
        tr = [str(g) for g in np.random.default_rng(7).choice(train, size=min(300, len(train)), replace=False)]
        test = sorted(g for g in G if G[g]["day"] >= CUT and (END is None or G[g]["day"] < END) and G[g]["y"] >= 0)
        wl = [g for g in test if G[g]["league"] == "WLDs"]
        if not WEEK and (len(test), len(wl)) != (321, 94): raise SystemExit(f"held-out counts {len(test)} / {len(wl)}, expected 321 / 94 (13 Nov tests)")
        # check against the saved port-check inputs (same code, 13 Nov)
        ref = {}
        for p in REFS:
            X = json.load(open(p))["x"]; worst, miss = 0.0, 0
            for g, x in X.items():
                if g not in G: miss += 1; continue
                for k in XKEYS:
                    if k not in x: continue
                    worst = max(worst, float(np.max(np.abs(np.array(G[g][k], float) - np.array(x[k], float)))))
                if x.get("real_blue_win", G[g]["y"]) != G[g]["y"]: miss += 1
            ref[p.name] = {"games": len(X), "missing or winner differs": miss, "largest input difference": worst}
        if any(v["missing or winner differs"] or v["largest input difference"] > 1e-9 for v in ref.values()): raise SystemExit(f"inputs differ from the port-check files: {ref}")
        out = {"source": "research/sim4/s4_heldout_inputs.py (2 Dec 2026 AEST)", "cutoff": CUT, "xkeys": list(XKEYS),
               "seed_rule": "held-out sim j of game g: 1 + crc32(g) * 10000 + j (s3_test.py, by game ID, S3_SEED 0)",
               "games": {g: {"x": {k: G[g][k] for k in XKEYS}, "day": G[g]["day"], "league": G[g]["league"], "y": G[g]["y"],
                             "p_v1": None if np.isnan(G[g]["p_v1"]) else G[g]["p_v1"], "seed_base": 1 + zlib.crc32(g.encode()) * 10_000} for g in G},
               "test": test, "train300": tr}
        chk = {"games with inputs": len(G), "training games (known winner)": len(train), "calibration sample": len(tr),
               "held-out games": len(test), "held-out Worlds games": len(wl), "held-out days": [min(G[g]["day"] for g in test), max(G[g]["day"] for g in test)],
               "held-out by league": pd.Series([G[g]["league"] for g in test]).value_counts().to_dict(),
               "held-out real blue win": round(float(np.mean([G[g]["y"] for g in test])), 4),
               "held-out games without p_v1": sum(np.isnan(G[g]["p_v1"]) for g in test),
               "port-check inputs (13 Nov) v these": ref}
        run._pending.append((OUT_J, json.dumps(out, separators=(",", ":"))))   # written only if the run finishes, as save_json
        run.save_json(OUT_C, chk); run.result("counts", [len(G), len(test), len(wl)]); run.result("port-check match", ref)
        print(json.dumps(chk, indent=1, default=int))

if __name__ == "__main__":
    main()
