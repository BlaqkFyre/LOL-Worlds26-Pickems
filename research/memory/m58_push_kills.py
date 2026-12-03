"""Kills inside a real Nexus push (1 Dec 2026 AEST; research/memory/nexus-push-plan.md; Luke: "Yes, push fights first"). The push copy
(m56) took the Nexus with no kills on the way, so the defenders who respawn stand there: Nexus with 4-5 defenders alive 37.3% in the sim
against 18.7% real (m57, the Worlds feed's health). Real pushes have kills: 0.82 by the attackers and 0.21 by the defenders per push (m55).
Pushes: m55's chosen ones (trigger B0: an enemy T3 down at the fight's last kill t1; label A1: the winners' Nexus falls in the chain of
events from t1, each within 60 s of the previous, fights included). The push runs from t1 to the Nexus (tN).
Per push, at t1 (official death timers, as m17 / m21 / m51; the sim uses the same timers): attackers and defenders alive, defenders who
come back before tN ("returners"), the push's length; and the kills in (t1, tN] by each side, with their time as a share of the push.
Fits (Poisson, ridge 1e-3 as lib.fit): the attackers' kills and the defenders' kills per push, on log push length (s / 10, plus 1),
defenders alive at t1, returners, attackers alive at t1. Research copy: fit on train (before 1 Sep), held-out Poisson deviance on test
(from 1 Sep) and Worlds against the train mean; app copy: fit on every game before the app cut (10 Nov). Also the kill times (21
quantiles of the share of the push) and the defenders alive at each attackers' kill.
Output: research/model/memory/m58_push_kills.json.
usage (repo root): python -I research/memory/m58_push_kills.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data, fit
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals, dead_at
from m21_fight_window import game_objects, fights_of, CHAIN

OUT = config.MEMORY_OUT
Q21 = np.linspace(0, 1, 21)
XN = ["intercept", "log push length (s/10 + 1)", "defenders alive at t1", "returners", "attackers alive at t1"]
r3 = lambda x: round(float(x), 3)

def pushes(ns, DEAD):
    ev, info = ns["ev"], ns["info"]; P = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; objs = game_objects(d); F = fights_of(d); dd = DEAD.get(g, {"blue": [], "red": []})
        K = d[d.type == "kill"]; kt, ks = K.t.values.astype(float), K.side.values
        evt = sorted([(float(t), "kill", s) for t, s in zip(kt, ks)] + [(o[0], o[2], o[1]) for o in objs])
        for i, (t0, t1, w) in enumerate(F):
            if w is None: continue
            o_ = "red" if w == "blue" else "blue"
            mine = [o for o in objs if o[1] == w and o[0] < t1 + 1e-3]
            if not any(o[2] == "T3" for o in mine): continue
            last, a1, kl = t1, False, []
            for (t, k, s) in evt:
                if t <= t1: continue
                if t - last > CHAIN: break
                last = t
                if k == "kill": kl.append((t, s))
                if k == "nexus": a1 = (s == w); tN = t; break
            if not a1: continue
            L = tN - t1
            ret = sum(1 for a, e in dd[o_] if a <= t1 < e and e < tN)
            P.append({"gid": g, "split": gi.split, "date": gi.date, "len": L, "def_alive": 5 - min(5, dead_at(dd[o_], t1)), "att_alive": 5 - min(5, dead_at(dd[w], t1)), "ret": ret,
                      "kw": sum(1 for t, s in kl if s == w), "kd": sum(1 for t, s in kl if s != w),
                      "fw": [(t - t1) / L for t, s in kl if s == w and L > 0], "fd": [(t - t1) / L for t, s in kl if s != w and L > 0],
                      "def_alive_at_kill": [5 - min(5, dead_at(dd[o_], t - 1e-3)) for t, s in kl if s == w],
                      "def_alive_tN": 5 - min(5, dead_at(dd[o_], tN))})
            break   # the game ends at its push
    return P

X = lambda R: np.array([[1.0, np.log(r["len"] / 10 + 1), r["def_alive"], r["ret"], r["att_alive"]] for r in R])

def main():
    with Run("memory_push_kills", params={"chain_s": CHAIN, "app_cut": APP_CUT},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m58"); info, ev = ns["info"], ns["ev"]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        P = pushes(ns, DEAD)
        R = {"source": "research/memory/m58_push_kills.py (1 Dec 2026 AEST)", "deaths matched to the file's XP": matched, "pushes": len(P), "inputs": XN,
             "pushes by split": {s: sum(r["split"] == s for r in P) for s in ("train", "test", "worlds")},
             "per push (mean): attackers' kills | defenders' kills": [r3(np.mean([r["kw"] for r in P])), r3(np.mean([r["kd"] for r in P]))],
             "attackers' kills per push (share 0, 1, 2, 3+)": [r3(np.mean([r["kw"] == k for r in P])) for k in (0, 1, 2)] + [r3(np.mean([r["kw"] >= 3 for r in P]))],
             "defenders' kills per push (share 0, 1, 2+)": [r3(np.mean([r["kd"] == k for r in P])) for k in (0, 1)] + [r3(np.mean([r["kd"] >= 2 for r in P]))],
             "returners per push (mean; share with any)": [r3(np.mean([r["ret"] for r in P])), r3(np.mean([r["ret"] > 0 for r in P]))],
             "defenders alive at t1 | at the Nexus, timers (share 0..5)": [[r3(np.mean([r["def_alive"] == k for r in P])) for k in range(6)], [r3(np.mean([r["def_alive_tN"] == k for r in P])) for k in range(6)]],
             "attackers' kill times, share of the push (21 quantiles)": [round(float(v), 3) for v in np.quantile([f for r in P for f in r["fw"]], Q21)],
             "defenders' kill times, share of the push (21 quantiles)": [round(float(v), 3) for v in np.quantile([f for r in P for f in r["fd"]], Q21)] if any(r["fd"] for r in P) else None,
             "defenders alive at each attackers' kill (share 1..5)": [r3(np.mean([a == k for r in P for a in r["def_alive_at_kill"]])) for k in range(1, 6)]}
        for nm, key in (("attackers' kills", "kw"), ("defenders' kills", "kd")):
            tr = [r for r in P if r["split"] == "train"]; ho = [r for r in P if r["split"] in ("test", "worlds")]
            y = lambda R_: np.array([float(r[key]) for r in R_])
            b = fit.poisson(X(tr), y(tr)); mu = np.exp(X(ho) @ b)
            ba = fit.poisson(X(P), y(P))
            R[nm] = {"research coef (train)": dict(zip(XN, [round(float(v), 4) for v in b])),
                     "held-out Poisson deviance, test + Worlds (model | train mean)": [r3(fit.poisson_dev(y(ho), mu)), r3(fit.poisson_dev(y(ho), np.full(len(ho), y(tr).mean())))],
                     "held-out mean real | predicted": [r3(y(ho).mean()), r3(mu.mean())],
                     "app coef (every push before the app cut)": dict(zip(XN, [round(float(v), 4) for v in ba])),
                     "app rows": sum(1 for r in P if r["date"] < APP_CUT)}
        run.result("per push kills", R["per push (mean): attackers' kills | defenders' kills"])
        run.save_json(OUT / "m58_push_kills.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
