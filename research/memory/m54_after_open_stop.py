"""After a window stops at an open Nexus, real (1 Dec 2026 AEST; Luke: "Yes, measure it". m53: the app's window steps match real at an
open Nexus, real teams also stop about 16% of the time there, yet 98% of real open Nexuses fall; so what follows a stop matters).
Every real won fight (m21: kills under 20 s apart, more kills wins; its window = the winners' objectives in a 60 s chain until the next
fight) whose window ends without the Nexus while the winners' Nexus stands open (m21's state at the window's end: an inhibitor down under
300 s, two nexus towers down under 180 s). The window's end = its last objective, else the fight's last kill. From that moment:
  state      losers and winners alive, seconds until the losers are all back (official death timers, as m17 / m21)
  next kill  seconds to the next kill (either side); next fight: seconds to its start and who won it (the same winners, the losers, even)
  outcome    the Nexus fell while still open (seconds to it), the Nexus closed first (an inhibitor or a nexus tower back), or the losers won
Research copy of s3_rates.py, all games and Worlds. The sim side is m54_after_open_stop_sim.js (same definitions on the play-by-play).
Output: research/model/memory/m54_after_open_stop.json.
usage (repo root): python -I research/memory/m54_after_open_stop.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
from m21_fight_window import game_objects, fights_of, OPT, CHAIN

OUT = config.MODEL_DIR / "memory"
QS = [.1, .25, .5, .75, .9]
qq = lambda a: [round(float(v), 1) for v in np.quantile(a, QS)] if len(a) else None

def open_at(objs, s, t):
    O = [o for o in objs if o[1] == s and o[0] < t]
    return any(o[2] == "inhib" and t - 300 < o[0] for o in O) and sum(1 for o in O if o[2] == "nxt" and t - 180 < o[0]) >= 2

def cases(ns, DEAD):
    ev, info = ns["ev"], ns["info"]; rows = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; glen = float(gi.len); objs = game_objects(d); F = fights_of(d); dd = DEAD.get(g, {"blue": [], "red": []})
        kt = np.sort(d[d.type == "kill"].t.values.astype(float))
        nx = [o for o in objs if o[2] == "nexus"]; tN = nx[0][0] if nx else glen; wN = nx[0][1] if nx else gi.win
        for i, (t0, t1, w) in enumerate(F):
            if w is None: continue
            o_ = "red" if w == "blue" else "blue"; nf = F[i + 1][0] if i + 1 < len(F) else 1e9
            anchor, end, fin = t1, t1, False
            for ob in objs:
                if ob[1] != w or ob[0] < t0: continue
                if ob[0] >= nf or ob[0] - anchor > CHAIN: break
                if ob[2] == "nexus": fin = True; break
                anchor = max(anchor, ob[0])
                if ob[2] in OPT: end = max(end, ob[0])
            if fin or not open_at(objs, w, end + 1e-3): continue
            back = sorted(e for a, e in dd[o_] if a <= end < e)
            nk = kt[kt > end + 1e-3]; nfi = next((f for f in F[i + 1:] if f[0] > end), None)
            t = end + 1
            while t < tN and open_at(objs, w, t): t += 1
            out = "Nexus fell while open" if (wN == w and t >= tN) else "losers won" if (t >= tN) else "Nexus closed first"
            rows.append({"split": gi.split, "la": 5 - min(5, dead_at(dd[o_], end)), "wa": 5 - min(5, dead_at(dd[w], end)), "ab": (back[-1] - end) if back else 0.0,
                         "next_kill": (nk[0] - end) if len(nk) else None, "next_fight": (nfi[0] - end) if nfi else None,
                         "next_fight_won": None if not nfi else ("winners" if nfi[2] == w else "losers" if nfi[2] == o_ else "even"),
                         "out": out, "to_nexus": (tN - end) if out == "Nexus fell while open" else None})
    return rows

def summ(R):
    n = len(R)
    if not n: return None
    nfw = [r["next_fight_won"] for r in R if r["next_fight_won"]]; tn = [r["to_nexus"] for r in R if r["to_nexus"] is not None]
    return {"stops at an open Nexus": n,
            "losers alive at the stop (share 0..5)": [round(sum(r["la"] == k for r in R) / n, 3) for k in range(6)],
            "s until losers all back (q10..90)": qq([r["ab"] for r in R]),
            "s to the next kill (q10..90)": qq([r["next_kill"] for r in R if r["next_kill"] is not None]),
            "s to the next fight (q10..90)": qq([r["next_fight"] for r in R if r["next_fight"] is not None]),
            "next fight won by (share: winners, losers, even)": [round(nfw.count(k) / max(1, len(nfw)), 3) for k in ("winners", "losers", "even")],
            "outcome (share)": {k: round(sum(r["out"] == k for r in R) / n, 3) for k in ("Nexus fell while open", "Nexus closed first", "losers won")},
            "s to the Nexus when it fell (q10..90)": qq(tn),
            "Nexus within 30 / 60 / 120 s of the stop (share of stops)": [round(sum(x <= c for x in tn) / n, 3) for c in (30, 60, 120)]}

def main():
    with Run("memory_after_open_stop", params={"copy": "research", "chain_s": CHAIN},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m54"); info, ev = ns["info"], ns["ev"]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        rows = cases(ns, DEAD)
        R = {"source": "research/memory/m54_after_open_stop.py (1 Dec 2026 AEST)", "deaths matched to the file's XP": matched,
             "all games": summ(rows), "split worlds": summ([r for r in rows if r["split"] == "worlds"])}
        run.result("all games: stops, outcome", [R["all games"]["stops at an open Nexus"], R["all games"]["outcome (share)"]])
        run.save_json(OUT / "m54_after_open_stop.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
