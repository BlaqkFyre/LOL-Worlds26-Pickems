"""Why v57's follow-up fights fire at a third of the real rate, real side (29 Nov 2026 AEST; Luke: "Main sim first"). The sim side is
m41_follow_inputs_sim.js (same cells and inputs, recorded inside the engine's follow-up draw).
  slices   m37's slices on the app copy (games before 10 Nov: the app hazard's own training games): 10 s from minute 14, at least 20 s
           after the last kill, with a dead edge (edge 1+).
  per cell (dead edge 1 / 2 / 3+ x the ahead side's base state): slices, slices per game, real fight-start rate, the app hazard's mean
           chance (SIM_TABLES.follow.hazard, from m39_fight_follow_app.json), and the mean of each input (seconds until the trailing side
           is all back, minute, abs lead, monster up, buff up, kills in the last 2 min).
Output: research/model/memory/m41_follow_inputs.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m41_follow_inputs.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals
import m37_fight_follow as M37

OUT = config.MODEL_DIR / "memory"
BSN = {"no lane open": "none", "3 left": "3", "2 left": "2", "0-1 left": "01"}

def cells(S, b):
    p = M37.sig(M37.Xfull(S) @ b); S = S.assign(p=p); ng = S.gid.nunique(); R = {"games": int(ng), "edge 1+ slices per game": round(len(S) / ng, 2)}
    for e in (1, 2, 3):
        for bs, short in BSN.items():
            q = S[(S.edge == e) & (S.bs == bs)]
            if not len(q): continue
            R[f"edge {e if e < 3 else '3+'}, {short}"] = {"slices": len(q), "per game": round(len(q) / ng, 3), "real rate": round(float(q.y.mean()), 4), "hazard mean": round(float(q.p.mean()), 4),
                "back s": round(float(q.back.mean()), 1), "minute": round(float(q.t.mean() / 60), 1), "abs lead k": round(float(q.abs_lead.mean()), 2), "monster up": round(float(q.mon.mean()), 3),
                "buff up": round(float(q.buff.mean()), 3), "log1p kills 2 min": round(float(q.k2.mean()), 3)}
    return R

def main():
    with Run("memory_follow_inputs", params={"copy": "app", "app_cut": APP_CUT, "slice_s": M37.SL, "gap_s": M37.GAP, "from_s": M37.FROM},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["app"]["v1"], INP["app"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("app", tag="m41"); info, ev = ns["info"], ns["ev"]
        ns["ev"] = ev = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        S = M37.slice_rows(ns, DEAD); S = S[S.edge > 0]
        H = json.load(open(OUT / "m39_fight_follow_app.json", encoding="utf-8"))["app block"]["hazard"]; b = np.array([H[k] for k in M37.BASEN + M37.DBN])
        R = {"source": "research/memory/m41_follow_inputs.py (29 Nov 2026 AEST)", "deaths matched": matched, "real (app copy, edge 1+ slices)": cells(S, b)}
        run.result("edge 1+ slices per game", R["real (app copy, edge 1+ slices)"]["edge 1+ slices per game"])
        run.save_json(OUT / "m41_follow_inputs.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
