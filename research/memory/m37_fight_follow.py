"""Follow-up fights, step 1: the research test of F1 and F2 (29 Nov 2026 AEST; plan research/memory/fight-start-plan.md; Luke: "Research
test f1 f2"). Research copy (gol.gg timelines; fit before 1 Sep, held out from 1 Sep and Worlds); nothing written to js/.
  slices   m36's: every 10 s from minute 14, at least 20 s after the last kill; outcome: a fight starts (a kill in the slice).
  inputs   base (what today's per-minute fight count reads, on 10 s slices): minute bands (14-19 .. 35+), abs lead, a monster up (dragon /
           elder / baron), a buff up (Baron / Elder, either side), kills in the last 2 min (log1p), pace style;
           dead / base terms: dead edge 1 / 2 / 3+, the ahead side's base state (3 / 2 / 0-1 left; for edge 0 the better side's),
           edge x base state (any edge x 3 / 2 / 0-1 left, edge count x 0-1 left), seconds until the trailing side is all back (/10).
  F1       A: today's count kept for edge-0 slices; a hazard on edge 1+ slices (fit on those) with base + dead / base terms.
           B: one hazard on every slice (base + dead / base terms) replacing the count.
           Scores: held-out log loss on edge 1+ slices (A | B | base inputs only) and on edge-0 slices (B | base inputs only), and
           fitted v real fight starts per 10 s in m36's cells.
  F2       real fights from minute 14 decided by kills (more kills): blue wins, from lead, v1, Baron / Elder direction (today's fight-side
           terms), + the dead edge at the fight's first kill (blue's fewer dead, signed; dummies 1 / 2 / 3+), + edge x the ahead side's
           base open (0-2 left). Held-out log loss: today's terms | + edge | + edge x base.
Ridge by 5-fold CV by game on training games (grid as m25).
Output: research/model/memory/m37_fight_follow.json and a run record.
usage (repo root): python -I research/memory/m37_fight_follow.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
import m21_fight_window as F
from m36_fight_starts import left_at, bstate, RANK
import m25_joint_replay as R5

OUT = config.MODEL_DIR / "memory"
SL, GAP, FROM, FOLDS, GRID = 10.0, 20.0, 14 * 60, 5, R5.GRID
BANDS = [(14, 20), (20, 25), (25, 30), (30, 35), (35, 999)]
BASEN = ["intercept"] + [f"minute {a}-{b}" for a, b in BANDS[1:]] + ["per_1k_abs_lead", "monster_up", "buff_up", "log1p_kills_last_2min", "pace_style"]
DBN = ["edge 1", "edge 2", "edge 3+", "base 3 left", "base 2 left", "base 0-1 left", "edge x 3 left", "edge x 2 left", "edge x 0-1 left",
       "edge count x 0-1 left", "per_10s_until_trailing_all_back"]
sig = lambda x: 1 / (1 + np.exp(-x))

def slice_rows(ns, DEAD):
    ev, info, GD = ns["ev"], ns["info"], ns["GD"]; out = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; glen = float(gi.len); objs = F.game_objects(d); dd = DEAD.get(g, {"blue": [], "red": []}); ST = F.State(objs)
        mine = {s: [o for o in objs if o[1] == s] for s in ("blue", "red")}
        bar = [(o[0], o[1]) for o in objs if o[2] == "baron"]; eld = [(o[0], o[1]) for o in objs if o[2] == "elder"]
        kt = d[d.type == "kill"].t.values.astype(float); t = FROM
        while t + SL <= glen:
            prev = kt[kt < t]
            if len(prev) and t - prev[-1] < GAP: t += SL; continue
            db, dr = dead_at(dd["blue"], t), dead_at(dd["red"], t); edge = abs(db - dr)
            if edge: ah = "blue" if db < dr else "red"; bs = bstate(left_at(mine[ah], t)); tr = "red" if ah == "blue" else "blue"
            else: ah = tr = None; bs = max((bstate(left_at(mine[s], t)) for s in ("blue", "red")), key=RANK.get)
            back = [e - t for s_, e in dd[tr] if s_ <= t < e] if tr else []
            gd = next((GD[(g, mm)] for mm in (int(t // 60), int(t // 60) - 1) if (g, mm) in GD and GD[(g, mm)] == GD[(g, mm)]), 0.0)
            A, _ = ST.avail("blue", t)
            out.append({"gid": g, "split": gi.split, "t": t, "y": int(((kt >= t) & (kt < t + SL)).any()), "edge": min(edge, 3), "bs": bs,
                        "abs_lead": min(abs(gd) / 1000, 15), "mon": int(A["dragon"] or A["elder"] or A["baron"]),
                        "buff": int(any(t - 180 < x <= t for x, _ in bar) or any(t - 150 < x <= t for x, _ in eld)),
                        "k2": float(np.log1p(((kt >= t - 120) & (kt < t)).sum())), "pace": float(gi.pace_s), "back": max(back) if back else 0.0})
            t += SL
    return pd.DataFrame(out)

def Xb(d):
    m = d.t.values / 60
    return np.c_[np.ones(len(d)), *[(m >= a) & (m < b) for a, b in BANDS[1:]], d.abs_lead, d.mon, d.buff, d.k2, d.pace].astype(float)
def Xd(d):
    e = d.edge.values; B = {k: (d.bs.values == k) for k in ("3 left", "2 left", "0-1 left")}; ea = e > 0
    return np.c_[e == 1, e == 2, e == 3, B["3 left"], B["2 left"], B["0-1 left"], ea * B["3 left"], ea * B["2 left"], ea * B["0-1 left"], e * B["0-1 left"], d.back.values / 10].astype(float)
Xfull = lambda d: np.c_[Xb(d), Xd(d)]

def rfit(X, y, l2, it=60):
    b = np.zeros(X.shape[1]); P = l2 * np.eye(X.shape[1]); P[0, 0] = 0
    for _ in range(it):
        p = sig(X @ b); H = X.T @ (X * (p * (1 - p))[:, None]) + P + 1e-9 * np.eye(len(b)); g = X.T @ (y - p) - P @ b
        st = np.linalg.solve(H, g); b += st
        if np.abs(st).max() < 1e-8: break
    return b
def lgl(X, b, y): p = np.clip(sig(X @ b), 1e-9, 1 - 1e-9); return round(float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))), 5)
def choose(tr, Xf):
    gids = np.array(sorted(tr.gid.unique())); rng = np.random.default_rng(37); fold = dict(zip(gids, rng.permutation(len(gids)) % FOLDS)); f = tr.gid.map(fold).values
    cv = {}
    for lam in GRID:
        a = 0.0
        for k in range(FOLDS):
            b = rfit(Xf(tr[f != k]), tr.y.values[f != k].astype(float), lam); h = tr[f == k]; a += lgl(Xf(h), b, h.y.values.astype(float)) * len(h)
        cv[lam] = round(a / len(tr), 6)
    return min(cv, key=cv.get), cv

def cells(d, p):
    out = {}
    for e in (0, 1, 2, 3):
        for bs in RANK:
            m = (d.edge.values == e) & (d.bs.values == bs)
            if m.sum(): out[f"dead edge {e if e < 3 else '3+'}, {bs}"] = [int(m.sum()), round(float(d.y.values[m].mean()), 4), round(float(p[m].mean()), 4)]
    return out

def f1(S):
    tr = S[S.split == "train"]; y = lambda d: d.y.values.astype(float); R = {}
    lb, cvb = choose(tr, Xb); bB = rfit(Xb(tr), y(tr), lb)
    lB, cvB = choose(tr, Xfull); bF = rfit(Xfull(tr), y(tr), lB)
    trE = tr[tr.edge > 0]; lA, cvA = choose(trE, Xfull); bA = rfit(Xfull(trE), y(trE), lA); lbE, _ = choose(trE, Xb); bBE = rfit(Xb(trE), y(trE), lbE)
    R["ridge"] = {"base inputs (all slices)": lb, "B (all slices)": lB, "A (edge 1+ slices)": lA, "base inputs (edge 1+ slices)": lbE}
    R["coef B"] = dict(zip(BASEN + DBN, np.round(bF, 4).tolist())); R["coef A"] = dict(zip(BASEN + DBN, np.round(bA, 4).tolist()))
    for s in ("test", "worlds"):
        q = S[S.split == s]; qE, q0 = q[q.edge > 0], q[q.edge == 0]
        R[s] = {"slices (edge 0 | edge 1+)": [len(q0), len(qE)],
                "edge 1+ log loss (A | B | base inputs fit on edge 1+ | base inputs fit on all)": [lgl(Xfull(qE), bA, y(qE)), lgl(Xfull(qE), bF, y(qE)), lgl(Xb(qE), bBE, y(qE)), lgl(Xb(qE), bB, y(qE))],
                "edge 0 log loss (B | base inputs)": [lgl(Xfull(q0), bF, y(q0)), lgl(Xb(q0), bB, y(q0))],
                "all slices log loss (B | base inputs)": [lgl(Xfull(q), bF, y(q)), lgl(Xb(q), bB, y(q))],
                "cells (slices, real, B fitted)": cells(q, sig(Xfull(q) @ bF)),
                "cells edge 1+ (slices, real, A fitted)": cells(qE, sig(Xfull(qE) @ bA))}
    return R

def fight_rows(ns, DEAD):
    ev, info, GD = ns["ev"], ns["info"], ns["GD"]; out = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; objs = F.game_objects(d); dd = DEAD.get(g, {"blue": [], "red": []}); mine = {s: [o for o in objs if o[1] == s] for s in ("blue", "red")}
        bar = [(o[0], o[1]) for o in objs if o[2] == "baron"]; eld = [(o[0], o[1]) for o in objs if o[2] == "elder"]
        for t0, t1, w in F.fights_of(d):
            if w is None or t0 < FROM: continue
            ts = t0 - 1e-3; db, dr = dead_at(dd["blue"], ts), dead_at(dd["red"], ts); sedge = int(np.clip(dr - db, -3, 3))
            ah = "blue" if sedge > 0 else "red" if sedge < 0 else None; L = left_at(mine[ah], t0) if ah else None
            gd = next((GD[(g, mm)] for mm in (int(t0 // 60), int(t0 // 60) - 1) if (g, mm) in GD and GD[(g, mm)] == GD[(g, mm)]), 0.0)
            bd = int(any(t0 - 180 < x <= t0 and s == "blue" for x, s in bar)) - int(any(t0 - 180 < x <= t0 and s == "red" for x, s in bar))
            ed = int(any(t0 - 150 < x <= t0 and s == "blue" for x, s in eld)) - int(any(t0 - 150 < x <= t0 and s == "red" for x, s in eld))
            out.append({"gid": g, "split": gi.split, "y": int(w == "blue"), "lead": float(np.clip(gd / 1000, -15, 15)), "z": float(gi.z), "bd": bd, "ed": ed,
                        "sedge": sedge, "open": int(L is not None and L <= 2) * np.sign(sedge)})
    return pd.DataFrame(out)

def f2(Fr):
    X0 = lambda d: np.c_[np.ones(len(d)), d.lead, d.z, d.bd, d.ed].astype(float)
    X1 = lambda d: np.c_[X0(d), *[(d.sedge.values == v).astype(int) - (d.sedge.values == -v).astype(int) for v in (1, 2, 3)]].astype(float)
    X2 = lambda d: np.c_[X1(d), d.open.values].astype(float)
    tr = Fr[Fr.split == "train"]; R = {"fights by dead edge (all splits)": Fr.sedge.abs().value_counts().sort_index().to_dict()}; B = {}
    for name, X in (("today's terms", X0), ("+ edge", X1), ("+ edge x base open", X2)):
        lam, _ = choose(tr, X); B[name] = (X, rfit(X(tr), tr.y.values.astype(float), lam), lam)
    R["ridge"] = {k: v[2] for k, v in B.items()}
    R["coef (+ edge x base open)"] = dict(zip(["intercept", "per_1k_lead", "per_v1_logit", "baron", "elder", "edge 1", "edge 2", "edge 3+", "edge x base open"], np.round(B["+ edge x base open"][1], 4).tolist()))
    for s in ("test", "worlds"):
        q = Fr[Fr.split == s]; R[s] = {"fights": len(q), "log loss (today's terms | + edge | + edge x base open)": [lgl(X(q), b, q.y.values.astype(float)) for X, b, _ in B.values()]}
        e = q[q.sedge != 0]
        if len(e):
            ahead = (np.sign(e.sedge.values) > 0)
            R[s]["fights with a dead edge: ahead side wins (real | today's | + edge | + edge x base)"] = [round(float((e.y.values == ahead).mean()), 3)] + \
                [round(float(np.where(ahead, sig(X(e) @ b), 1 - sig(X(e) @ b)).mean()), 3) for X, b, _ in B.values()]
    return R

def main():
    with Run("memory_fight_follow", params={"slice_s": SL, "gap_s": GAP, "from_s": FROM, "split": config.SPLIT, "copy": "research", "ridge_grid": GRID},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m37"); DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT)
        S = slice_rows(ns, DEAD); Fr = fight_rows(ns, DEAD)
        R = {"source": "research/memory/m37_fight_follow.py (29 Nov 2026 AEST)", "deaths matched": matched, "slices by split": S.split.value_counts().to_dict(),
             "fights by split": Fr.split.value_counts().to_dict(), "F1": f1(S), "F2": f2(Fr)}
        for s in ("test", "worlds"): run.result(f"F1 {s}", {k: R["F1"][s][k] for k in R["F1"][s] if "log loss" in k}); run.result(f"F2 {s}", R["F2"][s])
        run.save_json(OUT / "m37_fight_follow.json", R)
        print(json.dumps({k: v for k, v in R.items()}, indent=1, default=str))

if __name__ == "__main__":
    main()
