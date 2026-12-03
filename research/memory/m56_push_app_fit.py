"""Nexus push check, the app copy (1 Dec 2026 AEST; research/memory/nexus-push-plan.md, Luke: "Yes, build in a copy").
m55's chosen check (label A1: the winners' Nexus falls in the push chain, fights included; trigger B0: an enemy T3 down at the fight's
last kill) refitted on every game before the app cut (10 Nov), as the other app tables, with the same inputs and ridge. Also the real
pushes' seconds from the fight's last kill to the Nexus and their kills, for the test of the copy (m56_push_test.js).
Writes research/model/memory/m56_push_app.json only (the test copy reads it; nothing in js/ is touched).
usage (repo root): python -I research/memory/m56_push_app_fit.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data, fit
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals
import m55_push_check as m55

OUT = config.MODEL_DIR / "memory"
Q21 = np.linspace(0, 1, 21)

def main():
    with Run("memory_push_app_fit", params={"app_cut": APP_CUT, "copy": "app", "label": "A1", "trigger": "B0", "ridge": 1.0},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["app"]["v1"], INP["app"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("app", tag="m56"); info, ev = ns["info"], ns["ev"]
        ns["ev"] = ev = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        rows, NG, _ = m55.build(ns, DEAD)
        X = np.array([r["x"] for r in rows]); y = np.array([float(r["A1"]) for r in rows])
        b = fit.logistic(X, y, ridge=1.0); p = fit.sigmoid(X @ b)
        P = [r for r in rows if r["A1"]]
        R = {"source": f"research/memory/m56_push_app_fit.py, gol.gg timelines before {APP_CUT}", "cutoff": APP_CUT, "label": "A1", "trigger": "B0",
             "deaths matched to the file's XP": matched, "rows": len(rows), "push share": round(float(y.mean()), 4),
             "in-sample log loss (model | base rate)": [round(fit.log_loss(y, p), 4), round(fit.log_loss(y, np.full(len(y), y.mean())), 4)],
             "coef": dict(zip(m55.XN, [round(float(v), 4) for v in b])),
             "real pushes: s from the last kill to the Nexus (21 quantiles)": [round(float(v), 1) for v in np.quantile([r["push_s"] for r in P], Q21)],
             "real pushes: kills by winners | losers (mean)": [round(float(np.mean([r["push_kills"]["winners"] for r in P])), 3), round(float(np.mean([r["push_kills"]["losers"] for r in P])), 3)],
             "real Nexus kills explained (B0, A1)": round(float(np.mean([bool(g["by"]["A1"]) for g in NG])), 3)}
        run.result("coef", R["coef"]); run.save_json(OUT / "m56_push_app.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
