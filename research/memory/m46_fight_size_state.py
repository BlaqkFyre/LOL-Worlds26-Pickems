"""Kill shape, step 2: fight type and size from the game state (29 Nov 2026 AEST; plan research/memory/kill-shape-plan.md; Luke: "Fit test").
m45 found the sim sizes fights by the clock (type mostly by phase, sizes by type and stage) where real fights grow with the gold lead.
Base: research/sim3/s3_fighttypes.py, run as it is (runpy, quiet) for each copy: its fights (kills under 20 s apart; type = the larger
side's players seen: 1-2 small, 3 skirmish, 4-5 team fight), its type model with the early terms (type_early) and its size tables.
  port     the app copy (S3_CUTOFF 10 Nov, the app's inputs) must reproduce research/local/sim4/app_params/fighttypes.json (type_early
           coefficients to 4 dp, size tables exactly), the tables the app's SIM_TABLES.P.fight_typed holds.
  type     today's inputs + the absolute gold lead in bands (2-5k, 5-10k, 10k+), the same bands from minute 25, and the leader's base
           open (a T3 of the gold leader's opponent down at the minute's start); form by 5-fold CV by game on training games.
  size     kills given type: today's tables by type and stage, split by the same lead bands (0-2k, 2-5k, 5-10k, 10k+), each cell shrunk
           toward its type x stage table with weight n / (n + k), k by 5-fold CV by game (grid below).
  scores   research copy (fit before 1 Sep): held-out log loss from 1 Sep and Worlds, new v today's, for type and size; mean kills per fight by
           lead band, real v predicted (type x size), new v today's.
Output: research/model/memory/m46_fight_size_state.json (app block: the new type coefficients and lead-split size tables) and a run record.
usage (repo root): python -I research/memory/m46_fight_size_state.py"""
import sys, os, io, contextlib, runpy; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np, pandas as pd
from lib import config
from lib.runlog import Run

OUT = config.MODEL_DIR / "memory"; L3 = config.R / "local" / "sim3"; SCRATCH = config.R / "local" / "memory"
APP_CUT = "2026-11-10"
INP = {"research": {"cut": None, "v1": config.R / "model" / "sim2" / "v1_games.csv", "comp": L3 / "out_11nov" / "comp3_games.csv"},
       "app": {"cut": APP_CUT, "v1": config.R / "local" / "sim1" / "v1_all" / "v1_games_all_fresh.csv", "comp": L3 / "refit_1110_v1fresh" / "fit" / "comp3_games.csv"}}
FTJ = config.R / "sim3" / "s3_fighttypes.py"; APPJ = config.R / "local" / "sim4" / "app_params" / "fighttypes.json"
BANDS = [(0, 2, "0-2k"), (2, 5, "2-5k"), (5, 10, "5-10k"), (10, 999, "10k+")]
KGRID = [0, 10, 30, 100, 300, 1000, 1e9]; FOLDS = 5

def run_ft(copy):
    inp = INP[copy]; out = SCRATCH / f"m46_fighttypes_{copy}.json"; old_argv, old_env = sys.argv, os.environ.get("S3_CUTOFF")
    if inp["cut"]: os.environ["S3_CUTOFF"] = inp["cut"]
    else: os.environ.pop("S3_CUTOFF", None)
    sys.argv = ["s3_fighttypes.py", str(config.TL_MATCH), str(config.TL_EVENTS), str(config.TL_GOLD), str(inp["v1"]), str(inp["comp"]), str(out)]
    try:
        with contextlib.redirect_stdout(io.StringIO()): ns = runpy.run_path(str(FTJ))
    finally:
        sys.argv = old_argv
        if old_env is None: os.environ.pop("S3_CUTOFF", None)
        else: os.environ["S3_CUTOFF"] = old_env
    return ns

def base_open(ns):
    """per fight row (gid, minute): the gold leader's opponent has lost a T3 before the minute's start"""
    ev = ns["ev"]; T3 = ev[(ev.type == "tower") & ev.detail.astype(str).str.startswith("T3")]
    t3 = {(g, s): np.sort(d.t.values.astype(float)) for (g, s), d in T3.groupby(["gid", "side"])}
    FT = ns["FT"]; out = []
    for g, m, gd in zip(FT.gid, FT.m, FT.gd):
        lead = "blue" if gd > 0 else "red"; a = t3.get((g, lead), np.array([])); out.append(int((a < 60 * m).any()) if gd != 0 else 0)
    return np.array(out, float)

def band_cols(gd):
    a = np.abs(gd) / 1000; return np.c_[(a >= 2) & (a < 5), (a >= 5) & (a < 10), a >= 10].astype(float)
def XTn(ns, d, bo):
    X = np.c_[ns["XT"](d), ns["EW"](d)]; B = band_cols(d.gd.values); late = (d.m.values >= 25).astype(float)[:, None]
    return np.c_[X, B, B * late, bo]
NTN = lambda ns: ns["NT"] + ["early 0-4", "early 5-9", "lead 2-5k", "lead 5-10k", "lead 10k+", "lead 2-5k from 25", "lead 5-10k from 25", "lead 10k+ from 25", "leader base open"]

def bandof(gd): a = abs(gd) / 1000; return next(n for lo, hi, n in BANDS if lo <= a < hi)
def size_tables(d, k, base_tabs):
    """per type x stage x lead band: the band's distribution shrunk toward the type x stage table"""
    out = {}
    for t in ("small", "skirmish", "teamfight"):
        out[t] = {}
        for stg in ("0-13", "14-24", "25-34", "35+"):
            out[t][stg] = {}; base = base_tabs[t][stg]
            for _, _, b in BANDS:
                q = d[(d.type == t) & (d.stg == stg) & (d.band == b)]; n = len(q)
                cnt = q.n.clip(upper=8).value_counts().to_dict(); keys = sorted(set(base) | {str(int(x)) for x in cnt})
                w = 0.0 if (n == 0 or k >= 1e8) else n / (n + k)
                p = {kk: (w * cnt.get(int(kk), 0) / max(n, 1) + (1 - w) * base.get(kk, 0.0)) for kk in keys}
                s = sum(p.values()); out[t][stg][b] = {kk: round(v / s, 4) for kk, v in p.items() if v > 0}
    return out
def size_ll(d, tabs, banded):
    p = [(tabs[t][s][b] if banded else tabs[t][s]).get(str(int(min(n, 8))), 1e-9) for t, s, b, n in zip(d.type, d.stg, d.band, d.n)]
    return float(-np.mean(np.log(np.clip(p, 1e-9, 1))))

def main():
    with Run("memory_fight_size_state", params={"bands": [b for _, _, b in BANDS], "k_grid": KGRID, "folds": FOLDS, "app_cut": APP_CUT},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, FTJ, APPJ, *[p for c in INP.values() for p in (c["v1"], c["comp"])]]) as run:
        R = {"source": "research/memory/m46_fight_size_state.py (29 Nov 2026 AEST)"}
        for copy in ("research", "app"):
            ns = run_ft(copy); FT = ns["FT"].copy(); res = ns["res"]
            FT["stg"] = FT.m.map(ns["STG"]); FT["band"] = [bandof(v) for v in FT.gd]; bo = base_open(ns)
            tr = (FT.split == "train").values; ftr = FT[tr]
            # type: today's form (port) and the new terms; ridge as s3_fighttypes (l2 = 1)
            X0 = np.c_[ns["XT"](FT), ns["EW"](FT)]; Xn = XTn(ns, FT, bo[:, None])
            B0 = ns["mn_fit"](X0[tr], FT.yi.values[tr]); Bn = ns["mn_fit"](Xn[tr], FT.yi.values[tr])
            C = {"fights by split": FT.split.value_counts().to_dict(), "leader base open share (train)": round(float(bo[tr].mean()), 3)}
            if copy == "app":
                A = json.load(open(APPJ)); d_type = max(abs(A["type_early"]["coef"][t][nm] - B0[i, j]) for j, t in enumerate(["skirmish", "teamfight"]) for i, nm in enumerate(ns["NT"] + ["early 0-4", "early 5-9"]))
                d_size = res["size_table"] == A["size_table"]
                C["port check"] = {"type_early largest difference": round(float(d_type), 6), "size tables identical": bool(d_size), "identical": bool(d_type < 1e-4 and d_size)}
            # size: lead-split tables, k by CV by game on training fights
            gids = np.array(sorted(ftr.gid.unique())); rng = np.random.default_rng(46); fold = dict(zip(gids, rng.permutation(len(gids)) % FOLDS)); f = ftr.gid.map(fold).values
            def base_from(d):
                bt = {}
                for t in ("small", "skirmish", "teamfight"):
                    bt[t] = {}
                    for stg in ("0-13", "14-24", "25-34", "35+"):
                        q = d[(d.type == t) & (d.stg == stg)]
                        if len(q) < 20: q = d[d.type == t]
                        bt[t][stg] = {str(int(k_)): float(v) for k_, v in q.n.clip(upper=8).value_counts(normalize=True).sort_index().items()}
                return bt
            cv = {}
            for k in KGRID:
                a = 0.0
                for j in range(FOLDS):
                    dt, dh = ftr[f != j], ftr[f == j]; a += size_ll(dh, size_tables(dt, k, base_from(dt)), True) * len(dh)
                cv[str(k)] = round(a / len(ftr), 5)
            kbest = float(min(cv, key=cv.get)); ST = size_tables(ftr, kbest, base_from(ftr)); S0 = base_from(ftr)
            C["size: CV log loss by shrink k"] = cv; C["size: k chosen"] = kbest
            if copy == "research":
                sig = {}
                for sp in ("test", "worlds"):
                    m_ = (FT.split == sp).values; q = FT[m_]
                    def P(X, B): Z = np.c_[np.zeros(len(X)), X @ B]; Pm = np.exp(Z - Z.max(1, keepdims=True)); return Pm / Pm.sum(1, keepdims=True)
                    P0, Pn = P(X0[m_], B0), P(Xn[m_], Bn); yi = q.yi.values
                    mean_n = lambda tabs, banded, t, s, b: sum(int(kk) * v for kk, v in (tabs[t][s][b] if banded else tabs[t][s]).items())
                    e0 = np.array([sum(P0[i, j] * mean_n(S0, False, t, s, b) for j, t in enumerate(("small", "skirmish", "teamfight"))) for i, (s, b) in enumerate(zip(q.stg, q.band))])
                    en = np.array([sum(Pn[i, j] * mean_n(ST, True, t, s, b) for j, t in enumerate(("small", "skirmish", "teamfight"))) for i, (s, b) in enumerate(zip(q.stg, q.band))])
                    sig[sp] = {"fights": len(q), "type log loss (new | today's form)": [round(float(-np.mean(np.log(Pn[np.arange(len(yi)), yi]))), 5), round(float(-np.mean(np.log(P0[np.arange(len(yi)), yi]))), 5)],
                               "size log loss (lead-split | today's tables)": [round(size_ll(q, ST, True), 5), round(size_ll(q, S0, False), 5)],
                               "kills per fight by lead band (real | new | today's)": {b: [round(float(q.n[(q.band == b).values].mean()), 2), round(float(en[(q.band == b).values].mean()), 2), round(float(e0[(q.band == b).values].mean()), 2)] for _, _, b in BANDS if (q.band == b).any()}}
                C["held-out"] = sig
            C["type coef (new)"] = {t: dict(zip(NTN(ns), np.round(Bn[:, i], 4).tolist())) for i, t in enumerate(["skirmish", "teamfight"])}
            C["size tables (lead-split)"] = ST
            R[copy] = C
        A = R["app"]
        R["app block"] = {"cutoff": APP_CUT, "source": f"research/memory/m46_fight_size_state.py, gol.gg timelines before {APP_CUT}", "bands": [b for _, _, b in BANDS],
                          "type_coef": A["type coef (new)"], "size_table": A["size tables (lead-split)"]}
        run.result("port", A.get("port check")); run.result("research held-out", R["research"].get("held-out"))
        run.save_json(OUT / "m46_fight_size_state.json", R)
        print(json.dumps({"port": A.get("port check"), "research": {k: v for k, v in R["research"].items() if k not in ("size tables (lead-split)",)}}, indent=1, default=str)[:15000])

if __name__ == "__main__":
    main()
