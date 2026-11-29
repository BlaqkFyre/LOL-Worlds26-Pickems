"""Why sim windows reset more than real ones, part 2 (29 Nov 2026 AEST; Luke: "Explore and resolve this issue, actually look into it").
m34 found two gaps at an open base: (1) the sim's won fights leave more losers alive (0 left: 2.2 v real 1.2), and (2) m21's stage 1, on
real 0-left fights, predicts a take 85% of the time where real windows take something 96%. This measures (1) and tests a fitted fix for (2).
  fight sizes   real won fights (m21's, censored out): winner and loser kills in the fight, by structures left and by minute band.
  window refit  m21's window model with interaction terms, the form chosen by 5-fold CV by game on training games only:
                  stage 1: S1  = m21's;  S1x = + up_nexus x enemy_alive, up_nxt x enemy_alive, up_inhib x enemy_alive;
                           S1xx = S1x + the same three x own_alive.
                  stage 2: S2 = m21's (intercept, alive edge, s until all back); S2x = + per_enemy_alive.
                held-out (research copy, from 1 Sep and Worlds) log loss of the chosen form v m21's, and calibration by structures left
                (real step-0 take share v the mean fitted chance; real first take = Nexus at 0 left v fitted), and m21's no-sim replay
                (Nexus share by structures left and alive edge, real v replayed) for both.
  app copy      the chosen form fitted on every game before 10 Nov; app block saved (stage1 / stage2 with the new term names), not written.
Output: research/model/memory/m35_window_refit.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m35_window_refit.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals, ll
import m21_fight_window as F

OUT = config.MODEL_DIR / "memory"
FOLDS = 5
X1_0, X2_0, S1N_0, S2T_0 = F.X1, F.X2, list(F.S1N), list(F.S2T)
EXP = ["nexus", "nxt", "inhib"]
S1FORMS = {"S1": [], "S1x": [f"up_{k} x enemy_alive" for k in EXP], "S1xx": [f"up_{k} x enemy_alive" for k in EXP] + [f"up_{k} x own_alive" for k in EXP]}
S2FORMS = {"S2": [], "S2x": ["per_enemy_alive"]}

def X1f(extra):
    def X1(d):
        c = [X1_0(d)]
        for n in extra:
            k, v = n.split(" x ")[0][3:], n.split(" x ")[1]
            c.append((d[f"up_{k}"].values * d[v].values).astype(float)[:, None])
        return np.hstack(c)
    return X1
def X2f(extra):
    def X2(d):
        cols = [np.ones(len(d)), (d.own_alive - d.enemy_alive).values, d.all_back.values / 10] + ([d.enemy_alive.values] if extra else [])
        base = np.c_[tuple(np.asarray(c, float) for c in cols)]; K, P = len(F.OPT), base.shape[1]; X = np.zeros((len(d), K, K * P))
        for k in range(K): X[:, k, k * P:(k + 1) * P] = base
        return X, np.c_[tuple(d[f"up_{k}"].values for k in F.OPT)].astype(bool)
    return X2
yb = lambda d: (d.y != "reset").values.astype(float)
yi = lambda d: np.array([F.OPT.index(v) for v in d.y])

def fit(ns, tr, f1, f2):
    b1 = ns["logit_fit"](X1f(S1FORMS[f1])(tr), yb(tr)); T = tr[tr.y != "reset"]; X, M = X2f(S2FORMS[f2])(T)
    return b1, F.clogit_fit(X, M, yi(T))

def choose(ns, tr):
    gids = np.array(sorted(tr.gid.unique())); rng = np.random.default_rng(35); fold = dict(zip(gids, rng.permutation(len(gids)) % FOLDS)); f = tr.gid.map(fold).values
    cv1, cv2 = {}, {}
    for f1 in S1FORMS:
        a = n = 0.0
        for k in range(FOLDS):
            b = ns["logit_fit"](X1f(S1FORMS[f1])(tr[f != k]), yb(tr[f != k])); ho = tr[f == k]; a += ll(X1f(S1FORMS[f1])(ho), b, yb(ho)) * len(ho); n += len(ho)
        cv1[f1] = round(a / n, 6)
    for f2 in S2FORMS:
        a = n = 0.0
        for k in range(FOLDS):
            T, H = tr[(f != k) & (tr.y != "reset").values], tr[(f == k) & (tr.y != "reset").values]
            X, M = X2f(S2FORMS[f2])(T); b = F.clogit_fit(X, M, yi(T)); Xh, Mh = X2f(S2FORMS[f2])(H); a += F.clogit_ll(Xh, Mh, yi(H), b) * len(H); n += len(H)
        cv2[f2] = round(a / n, 6)
    return min(cv1, key=cv1.get), min(cv2, key=cv2.get), cv1, cv2

def calib(Fd, b1, b2, f1, f2):
    """step 0 of each held-out won fight (m21's fight rows carry the step-0 inputs at the last kill): real take share v the mean fitted
    chance, and the Nexus as first take, by structures left"""
    out = {}
    for sp in ("test", "worlds"):
        q = Fd[(Fd.split == sp) & ~Fd.censored]
        if not len(q): continue
        p1 = 1 / (1 + np.exp(-X1f(S1FORMS[f1])(q) @ b1)); X, M = X2f(S2FORMS[f2])(q); p2 = F.clogit_p(X, M, b2); took = q.took.values; r = {}
        for L in (0, 1, 2, 3):
            m = (q.left == L).values
            if m.sum(): r[f"{L} left"] = {"fights": int(m.sum()), "take at step 0 (real | fitted)": [round(float(np.mean([len(t) > 0 for t in took[m]])), 3), round(float(p1[m].mean()), 3)],
                                         "first take Nexus (real | fitted)": [round(float(np.mean([bool(t) and t[0] == "nexus" for t in took[m]])), 3), round(float((p1 * p2[:, F.OPT.index("nexus")])[m].mean()), 3)]}
        out[sp] = r
    return out

def sizes(ns, Fd):
    """winner and loser kills in each won fight (the fight's kills: m21.fights_of groups kills under 20 s apart)"""
    ev = ns["ev"]; KS = {}
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        k = d[d.type == "kill"]
        if not len(k): continue
        kt, ks = k.t.values.astype(float), k.side.values; grp = np.cumsum(np.r_[True, np.diff(kt) > 20])
        KS[g] = [(int((ks[grp == gi] == "blue").sum()), int((ks[grp == gi] == "red").sum())) for gi in np.unique(grp)]
    wk, lk = [], []
    for r in Fd.itertuples():
        b, rd = KS[r.gid][int(r.fi)]; wk.append(b if r.w == "blue" else rd); lk.append(rd if r.w == "blue" else b)
    D = Fd.assign(wk=wk, lk=lk); R = {}
    for name, sel in [("no lane open", D.left.isna())] + [(f"{L} left", D.left == L) for L in (0, 1, 2, 3)]:
        q = D[sel]
        if len(q): R[name] = {"fights": len(q), "winner kills (mean)": round(float(q.wk.mean()), 2), "loser kills (mean)": round(float(q.lk.mean()), 2),
                              "winner kills 1 / 2 / 3 / 4 / 5+ (share)": [round(float((q.wk == v).mean() if v < 5 else (q.wk >= 5).mean()), 3) for v in (1, 2, 3, 4, 5)]}
    for lo, hi in ((0, 15), (15, 25), (25, 35), (35, 99)):
        q = D[(D.t1 >= lo * 60) & (D.t1 < hi * 60)]
        if len(q): R[f"minute {lo}-{hi}"] = {"fights": len(q), "winner kills (mean)": round(float(q.wk.mean()), 2), "loser kills (mean)": round(float(q.lk.mean()), 2)}
    return R

def main():
    with Run("memory_window_refit", params={"split": config.SPLIT, "chain_s": F.CHAIN, "app_cut": APP_CUT, "s1_forms": S1FORMS, "s2_forms": S2FORMS, "folds": FOLDS},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, *[p for c in INP.values() for p in (c["v1"], c["comp"])]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        R = {"source": "research/memory/m35_window_refit.py (29 Nov 2026 AEST)"}
        for copy in ("research", "app"):
            ns = rates(copy, tag="m35"); info, ev = ns["info"], ns["ev"]
            if copy == "app": ns["ev"] = ev = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
            DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
            S, Fd, _, _ = F.window_rows(ns, DEAD)
            tr = S[S.split == "train"]
            if copy == "research":
                f1, f2, cv1, cv2 = choose(ns, tr)
                b1, b2 = fit(ns, tr, f1, f2); a1, a2 = fit(ns, tr, "S1", "S2")
                R["forms chosen (CV by game, training games)"] = {"stage 1": f1, "stage 2": f2, "CV stage 1": cv1, "CV stage 2": cv2}
                sc = {}
                for sp in ("test", "worlds"):
                    q = S[S.split == sp]; qT = q[q.y != "reset"]
                    X, M = X2f(S2FORMS[f2])(qT); X0, M0 = X2f([])(qT)
                    sc[sp] = {"stage 1 log loss (chosen | m21's form)": [ll(X1f(S1FORMS[f1])(q), b1, yb(q)), ll(X1f([])(q), a1, yb(q))],
                              "stage 2 log loss (chosen | m21's form)": [F.clogit_ll(X, M, yi(qT), b2), F.clogit_ll(X0, M0, yi(qT), a2)]}
                R["held-out scores"] = sc
                R["step-0 calibration (m21's form)"] = calib(Fd, a1, a2, "S1", "S2"); R["step-0 calibration (chosen form)"] = calib(Fd, b1, b2, f1, f2)
                R["fight sizes (real won fights, all games)"] = sizes(ns, Fd[~Fd.censored])
                Fdc = Fd.copy()
                # replay with each form: m21.replay reads X1 / X2 / S1N from its module
                TT = F.fit_window(ns, S)[3]
                R["no-sim replay, m21's form (fights, real, replayed; from m21_fight_window.json, same fit)"] = json.load(open(OUT / "m21_fight_window.json", encoding="utf-8"))["research"]["window"]["replay (no sim): fights, real share, fitted share"]
                F.X1, F.X2 = X1f(S1FORMS[f1]), X2f(S2FORMS[f2])
                try: R["no-sim replay, chosen form (fights, real, replayed)"] = F.replay(ns, Fdc, DEAD, b1, b2, TT)
                finally: F.X1, F.X2 = X1_0, X2_0
            else:
                b1, b2 = fit(ns, tr, f1, f2)
                n1 = S1N_0 + S1FORMS[f1]; n2 = S2T_0 + S2FORMS[f2]; P = len(n2)
                R["app block"] = {"source": f"research/memory/m35_window_refit.py ({f1}, {f2}), gol.gg timelines before {APP_CUT}", "options": F.OPT,
                                  "stage1": dict(zip(n1, np.round(b1, 4).tolist())), "stage2": {k: dict(zip(n2, np.round(b2[i * P:(i + 1) * P], 4).tolist())) for i, k in enumerate(F.OPT)}}
        run.result("forms", R["forms chosen (CV by game, training games)"]); run.result("held-out", R["held-out scores"])
        run.save_json(OUT / "m35_window_refit.json", R)
        print(json.dumps({k: v for k, v in R.items() if k != "app block"}, indent=1, default=str))

if __name__ == "__main__":
    main()
