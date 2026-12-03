"""Finishing games once the base is open: the fits (29 Nov 2026 AEST; plan research/memory/open-base-plan.md; Luke: "fit and test together").
  A  open-base window: the window model (m21: stage 1 take or reset, stage 2 which option) refitted on the steps of won fights that start
     with 0-1 structures left to the enemy Nexus, as a shift from today's window model: today's coefficients are an offset and only the
     shift is fitted, with a ridge on it (strength by 5-fold CV by game on training games), so the few fights move it only where they agree.
     Window rows as m21.window_rows (copied below with each row's structures left at its fight's start; m21 runs nothing on import).
     Checks (research copy, held out from 1 Sep and Worlds): log loss on 0-1-left steps, shifted v today's; step-0 calibration (take
     share and the Nexus as first take, real v fitted); m21's no-sim replay of the 0-1-left fights with each.
  B  fight starts at an open base with nobody more dead: m37's slices (10 s from minute 14, 20 s after the last kill) with dead edge 0 and
     a lane open for the better-placed side (3 / 2 / 0-1 left); the hazard form of v57's follow-up fights (today's count inputs) plus the
     base state; these slices then belong to the hazard (the engine drops today's fights in them, as for v57's follow-ups). Checks:
     held-out log loss v the same inputs without the base terms, and cells, real v fitted.
App copy (games before 10 Nov): both refitted; app block saved in the result file; --write-app writes it as SIM_TABLES.open (v58).
Output: research/model/memory/m42_open_base_fit.json and a run record.
usage (repo root): python -I research/memory/m42_open_base_fit.py [--write-app]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals
import m21_fight_window as F
import m37_fight_follow as M37

OUT = config.MEMORY_OUT
GRID = [0.3, 1, 3, 10, 30, 100, 300, 1000]
FOLDS = 5
sig = lambda x: 1 / (1 + np.exp(-x))

# ---------- A: window rows with structures left (m21.window_rows, copied; + "left") ----------
def window_rows(ns, DEAD):
    ev, info, GD = ns["ev"], ns["info"], ns["GD"]; S, F_rows = [], []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; glen, gwin = float(gi.len), gi.win
        objs = F.game_objects(d); ST = F.State(objs); dd = DEAD.get(g, {"blue": [], "red": []}); FL = F.fights_of(d)
        for i, (t0, t1, w) in enumerate(FL):
            if w is None: continue
            bar_t = [o[0] for o in objs if o[1] == w and o[2] == "baron"]; eld_t = [o[0] for o in objs if o[1] == w and o[2] == "elder"]
            nf = FL[i + 1][0] if i + 1 < len(FL) else 1e9
            seq, anchor = [], t1
            for o in [o for o in objs if o[1] == w and t0 <= o[0] < nf]:
                if o[0] - anchor > F.CHAIN: break
                seq.append(o); anchor = max(anchor, o[0])
            opts = [o for o in seq if o[2] in F.OPT]
            A0, left0 = ST.avail(w, t0, []); ta, cens = t1, False
            for jj in range(len(opts) + 1):
                y = opts[jj][2] if jj < len(opts) else "reset"
                if y == "reset":
                    if glen < min(nf, ta + F.CHAIN) and gwin != w: cens = True; break
                    if opts and opts[-1][2] == "nexus": break
                A, _ = F.State([o for o in objs if o not in opts[jj:]]).avail(w, ta + 1e-3, [])
                if y != "reset" and not A[y]: A[y] = True
                f = F.feats(gi, w, ta, t1, jj, dd, A, GD, g, bar_t, eld_t)
                S.append({"gid": g, "split": gi.split, "y": y, "left": left0, "dt": (opts[jj][0] - ta) if y != "reset" else None, **f})
                if y != "reset":
                    ta = max(ta, opts[jj][0])
                    if y == "nexus": break
            fa = F.feats(gi, w, t1, t1, 0, dd, A0, GD, g, bar_t, eld_t)
            F_rows.append({"gid": g, "fi": i, "split": gi.split, "t1": t1, "w": w, "censored": cens, "left": left0, **fa,
                           "took": [o[2] for o in opts], "took_t": [o[0] for o in opts]})
    return pd.DataFrame(S), pd.DataFrame(F_rows)

yb = lambda d: (d.y != "reset").values.astype(float)
yi = lambda d: np.array([F.OPT.index(v) for v in d.y])
def fit1(X, off, y, lam, it=60):
    b = np.zeros(X.shape[1])
    for _ in range(it):
        p = sig(off + X @ b); H = X.T @ (X * (p * (1 - p))[:, None]) + lam * np.eye(len(b)); g = X.T @ (y - p) - lam * b
        st = np.linalg.solve(H, g); b += st
        if np.abs(st).max() < 1e-8: break
    return b
def fit2(X, M, yv, b0, lam, it=60):
    """conditional logit shift: utilities X @ (b0 + d), ridge on d"""
    d = np.zeros(X.shape[2])
    for _ in range(it):
        u = np.where(M, X @ (b0 + d), -np.inf); u -= u.max(1, keepdims=True); p = np.exp(u); p /= p.sum(1, keepdims=True)
        xb = np.einsum("rk,rkp->rp", p, X); xc = X[np.arange(len(yv)), yv]; g = (xc - xb).sum(0) - lam * d
        H = np.einsum("rk,rkp,rkq->pq", p, X, X) - np.einsum("rp,rq->pq", xb, xb) + lam * np.eye(len(d)); st = np.linalg.solve(H, g); d += st
        if np.abs(st).max() < 1e-8: break
    return d
def ll1(X, b, y): p = np.clip(sig(X @ b), 1e-9, 1 - 1e-9); return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))

def fit_A(S, b1, b2, cv=True, lam=None):
    """the shift (d1, d2) on 0-1-left steps; ridge by 5-fold CV by game unless given"""
    O = S[S.left.isin([0, 1])]; T = O[O.y != "reset"]
    def fit(d_, l1, l2):
        X = F.X1(d_); a = fit1(X, X @ b1, yb(d_), l1); Tt = d_[d_.y != "reset"]; X2, M2 = F.X2(Tt); return a, fit2(X2, M2, yi(Tt), b2, l2)
    if not cv: return fit(O, *lam), lam, None
    gids = np.array(sorted(O.gid.unique())); rng = np.random.default_rng(42); fold = dict(zip(gids, rng.permutation(len(gids)) % FOLDS)); f = O.gid.map(fold).values
    cv1, cv2 = {}, {}
    for lam_ in GRID:
        a1 = a2 = n1 = n2 = 0.0
        for k in range(FOLDS):
            d1, d2 = fit(O[f != k], lam_, lam_); h = O[f == k]; hT = h[h.y != "reset"]
            a1 += ll1(F.X1(h), b1 + d1, yb(h)) * len(h); n1 += len(h)
            if len(hT): X2, M2 = F.X2(hT); a2 += F.clogit_ll(X2, M2, yi(hT), b2 + d2) * len(hT); n2 += len(hT)
        cv1[lam_] = round(a1 / n1, 5); cv2[lam_] = round(a2 / max(n2, 1), 5)
    l1, l2 = min(cv1, key=cv1.get), min(cv2, key=cv2.get)
    return fit(O, l1, l2), (l1, l2), {"stage 1": cv1, "stage 2": cv2}

def calib(Fd, b1, b2):
    out = {}
    for sp in ("test", "worlds"):
        q = Fd[(Fd.split == sp) & ~Fd.censored]; r = {}
        for L in (0, 1):
            z = q[q.left == L]
            if not len(z): continue
            p1 = sig(F.X1(z) @ b1); X, M = F.X2(z); p2 = F.clogit_p(X, M, b2)
            r[f"{L} left"] = {"fights": len(z), "take at step 0 (real | fitted)": [round(float(np.mean([len(t) > 0 for t in z.took])), 3), round(float(p1.mean()), 3)],
                              "first take Nexus (real | fitted)": [round(float(np.mean([bool(t) and t[0] == "nexus" for t in z.took])), 3), round(float((p1 * p2[:, F.OPT.index("nexus")]).mean()), 3)] if L == 0 else None}
        out[sp] = r
    return out

# ---------- B: open-base slices with nobody more dead ----------
BN = M37.BASEN + ["base 3 left", "base 2 left", "base 0-1 left"]
def XB(d, base=True):
    X = M37.Xb(d)
    if not base: return X
    return np.c_[X, d.bs.values == "3 left", d.bs.values == "2 left", d.bs.values == "0-1 left"].astype(float)
def fit_B(S, copy):
    O = S[(S.edge == 0) & (S.bs != "no lane open")]; tr = O[O.split == "train"] if copy == "research" else O
    lam, cv = M37.choose(tr, XB); b = M37.rfit(XB(tr), tr.y.values.astype(float), lam)
    lam0, _ = M37.choose(tr, lambda d: XB(d, False)); b0 = M37.rfit(XB(tr, False), tr.y.values.astype(float), lam0)
    R = {"ridge": lam, "slices (fit)": len(tr), "fights (fit)": int(tr.y.sum()), "coef": dict(zip(BN, np.round(b, 4).tolist()))}
    if copy == "research":
        for sp in ("test", "worlds"):
            q = O[O.split == sp]
            if not len(q): continue
            p = sig(XB(q) @ b)
            R[sp] = {"slices": len(q), "log loss (base terms | without)": [round(M37.lgl(XB(q), b, q.y.values.astype(float)), 5), round(M37.lgl(XB(q, False), b0, q.y.values.astype(float)), 5)],
                     "cells (slices, real, fitted)": {bs: [int((q.bs == bs).sum()), round(float(q.y[q.bs == bs].mean()), 4), round(float(p[(q.bs == bs).values].mean()), 4)] for bs in ("3 left", "2 left", "0-1 left") if (q.bs == bs).any()}}
    return R

def main():
    with Run("memory_open_base_fit", params={"split": config.SPLIT, "app_cut": APP_CUT, "chain_s": F.CHAIN, "grid": GRID, "slice_s": M37.SL},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, *[p for c in INP.values() for p in (c["v1"], c["comp"])]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        R = {"source": "research/memory/m42_open_base_fit.py (29 Nov 2026 AEST)"}
        m21 = None if config.CUTOFF_RUN else json.load(open(OUT / "m21_fight_window.json", encoding="utf-8"))["app block"]   # app copy only
        for copy in config.COPIES:
            ns = rates(copy, tag="m42"); info, ev = ns["info"], ns["ev"]
            if copy == "app": ns["ev"] = ev = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
            DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
            S, Fd = window_rows(ns, DEAD); C = {"deaths matched": matched, "steps": len(S), "0-1-left steps (all splits)": int(S.left.isin([0, 1]).sum())}
            if copy == "research":
                W, b1, b2, TT = F.fit_window(ns, S)
                (d1, d2), lam, cv = fit_A(S[S.split == "train"], b1, b2)
                C["A"] = {"ridge (stage 1, stage 2)": list(lam), "CV": cv, "0-1-left training steps": int(S[(S.split == "train") & S.left.isin([0, 1])].shape[0]),
                          # saved from 2 Dec 2026 AEST (research-sim-port-plan.md, step 1): the research shift, as the app copy's
                          "stage1 shift": dict(zip(F.S1N, np.round(d1, 4).tolist())), "stage2 shift": {k: dict(zip(F.S2T, np.round(d2[i * 3:(i + 1) * 3], 4).tolist())) for i, k in enumerate(F.OPT)}}
                for sp in ("test", "worlds"):
                    q = S[(S.split == sp) & S.left.isin([0, 1])]; qT = q[q.y != "reset"]; X2, M2 = F.X2(qT)
                    C["A"][sp] = {"steps": len(q), "stage 1 log loss (shifted | today's)": [round(ll1(F.X1(q), b1 + d1, yb(q)), 5), round(ll1(F.X1(q), b1, yb(q)), 5)],
                                  "stage 2 log loss (shifted | today's)": [F.clogit_ll(X2, M2, yi(qT), b2 + d2), F.clogit_ll(X2, M2, yi(qT), b2)] if len(qT) else None}
                C["A"]["step-0 calibration (today's)"] = calib(Fd, b1, b2); C["A"]["step-0 calibration (shifted)"] = calib(Fd, b1 + d1, b2 + d2)
                Fo = Fd[Fd.left.isin([0, 1]) & ~Fd.censored]
                C["A"]["no-sim replay, 0-1-left fights (today's)"] = F.replay(ns, Fo, DEAD, b1, b2, TT)
                C["A"]["no-sim replay, 0-1-left fights (shifted)"] = F.replay(ns, Fo, DEAD, b1 + d1, b2 + d2, TT)
                lamA = lam
            else:
                b1 = np.array([m21["stage1"][k] for k in F.S1N]); b2 = np.concatenate([[m21["stage2"][k][n] for n in F.S2T] for k in F.OPT])
                (d1, d2), lamA_app, cv = fit_A(S, b1, b2)
                C["A"] = {"ridge (stage 1, stage 2)": list(lamA_app), "CV": cv, "0-1-left steps": int(S.left.isin([0, 1]).sum()),
                          "stage1 shift": dict(zip(F.S1N, np.round(d1, 4).tolist())), "stage2 shift": {k: dict(zip(F.S2T, np.round(d2[i * 3:(i + 1) * 3], 4).tolist())) for i, k in enumerate(F.OPT)}}
            SL = M37.slice_rows(ns, DEAD); C["B"] = fit_B(SL, copy)
            R[copy] = C
        if not config.CUTOFF_RUN:   # cutoff runs (walk-forward) skip the app copy and every js/ and app_params write
            A = R["app"]
            R["app block"] = {"cutoff": APP_CUT, "source": f"research/memory/m42_open_base_fit.py, gol.gg timelines before {APP_CUT}",
                              "window_open": {"left_max": 1, "stage1_shift": A["A"]["stage1 shift"], "stage2_shift": A["A"]["stage2 shift"]},
                              "hazard_open": A["B"]["coef"]}
        Rr = R["research"]   # research block in the app's shape (2 Dec 2026 AEST; research-sim-port-plan.md, step 1)
        R["research block (app shape)"] = {"cutoff": config.SPLIT, "source": f"research/memory/m42_open_base_fit.py, gol.gg timelines before {config.SPLIT}",
                                           "window_open": {"left_max": 1, "stage1_shift": Rr["A"]["stage1 shift"], "stage2_shift": Rr["A"]["stage2 shift"]},
                                           "hazard_open": Rr["B"]["coef"]}
        for sp in ("test", "worlds"):
            run.result(f"A {sp}", R["research"]["A"].get(sp)); run.result(f"B {sp}", {k: v for k, v in R["research"]["B"].get(sp, {}).items() if "log loss" in k})
        run.save_json(OUT / "m42_open_base_fit.json", R)
        print(json.dumps({c: {k: v for k, v in R[c].items() if k in ("A", "B")} for c in ("research",)}, indent=1, default=str)[:20000])

def write_app(block):
    """SIM_TABLES.open in js/sim-tables.js, between markers (nothing else in that file is touched; re-running replaces it)"""
    import re
    JS = config.ROOT / "js" / "sim-tables.js"
    START, END = "/* open-base tables: BUILT BY research/memory/m42_open_base_fit.py, never edit by hand */", "/* end open-base tables */"
    txt = f"{START}\nwindow.SIM_TABLES.open = {json.dumps(block, separators=(',', ':'))};\n{END}\n"
    js = JS.read_text(encoding="utf-8"); js = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", js, flags=re.S).rstrip("\n") + "\n" + txt
    tmp = JS.with_suffix(".tmp"); tmp.write_text(js, encoding="utf-8"); tmp.replace(JS)

if __name__ == "__main__":
    if "--write-app" in sys.argv[1:]:   # v58 (29 Nov; Luke: "All, build, test commit push"): writes the app block saved by the 20261129T052446Z run
        write_app(json.load(open(OUT / "m42_open_base_fit.json", encoding="utf-8"))["app block"])
    else: main()
