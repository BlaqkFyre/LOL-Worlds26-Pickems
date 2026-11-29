"""Why sim windows reset more than real ones: the window model's step-0 inputs, real (29 Nov 2026 AEST; Luke: "Explore and resolve this
issue, actually look into it"). The sim side is m34_window_inputs_sim.js (same inputs, recorded inside fwRun).
  fights    m21's won fights (gol.gg timelines, research copy; censored left out), each with m21's step-0 inputs at the last kill: players
            alive, seconds until the first / last dead loser is back, lead, v1, buffs, minute, what is up (at the fight's start, as m21's
            F_rows), and structures left at the fight's start.
  counts    by structures left (0-3, and no lane open): fights; mean of each input; quantiles of seconds until all losers are back;
            share of fights with each option up; the app's stage 1 (m21 app block, as in js/sim-tables.js) take chance at step 0 from
            these inputs (mean); the real share taking something; the real first take by kind.
Output: research/model/memory/m34_window_inputs.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m34_window_inputs.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals
import m21_fight_window as F

OUT = config.MODEL_DIR / "memory"
QS = [.1, .25, .5, .75, .9]
r3 = lambda x: round(float(x), 3)

def summary(q, b):
    p = 1 / (1 + np.exp(-F.X1(q) @ b))
    return {"fights": len(q), "mean own alive": r3(q.own_alive.mean()), "mean enemy alive": r3(q.enemy_alive.mean()),
            "mean s until first loser back": r3(q.first_back.mean()), "mean s until all losers back": r3(q.all_back.mean()),
            "s until all losers back (10/25/50/75/90%)": [r3(v) for v in np.quantile(q.all_back, QS)],
            "share with no loser dead": r3((q.all_back == 0).mean()), "mean lead (k, winner's side)": r3(q.lead.mean()), "mean v1 (winner's side)": r3(q.z.mean()),
            "baron buff": r3(q.baron_buff.mean()), "elder buff": r3(q.elder_buff.mean()), "mean minute": r3(q["min"].mean()),
            "up (share)": {k: r3(q[f"up_{k}"].mean()) for k in F.OPT},
            "app stage 1 take chance at step 0 (mean)": r3(p.mean()), "real share taking something": r3(q.took.map(len).gt(0).mean()),
            "real first take (share of fights)": {k: r3(q.took.map(lambda t: bool(t) and t[0] == k).mean()) for k in F.OPT},
            "real Nexus in the window": r3(q.took.map(lambda t: "nexus" in t).mean())}

def main():
    with Run("memory_window_inputs", params={"split": config.SPLIT, "chain_s": F.CHAIN, "copy": "research", "stage1": "m21 app block"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m34"); DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT)
        _, Fd, _, _ = F.window_rows(ns, DEAD); Fd = Fd[~Fd.censored]
        S1 = json.load(open(OUT / "m21_fight_window.json", encoding="utf-8"))["app block"]["stage1"]; b = np.array([S1[k] for k in F.S1N])
        R = {"source": "research/memory/m34_window_inputs.py (29 Nov 2026 AEST)", "deaths matched": matched, "games": len(ns["info"]), "won fights": len(Fd)}
        R["all won fights"] = summary(Fd, b); R["no lane open"] = summary(Fd[Fd.left.isna()], b)
        R["by structures left"] = {str(L): summary(Fd[Fd.left == L], b) for L in (0, 1, 2, 3)}
        run.result("0 left", {k: R["by structures left"]["0"][k] for k in ("fights", "app stage 1 take chance at step 0 (mean)", "real share taking something")})
        run.save_json(OUT / "m34_window_inputs.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
