"""When a Nexus opens, real (1 Dec 2026 AEST; Luke: "Yes, trace it". m52_nexus_stall_trace.js found 88% of the sim's stalls open when a
window takes the second nexus tower, and the window then mostly stops, often with the losers nearly all alive).
For every real opening (the first second a side's Nexus stands open by m51's rule: an inhibitor down under 300 s, two nexus towers down
under 180 s), at the structure that opened it: players alive on each side (official death timers, as m17 / m21 / m51), seconds until the
losers are all back, and whether the Nexus fell while it stood open; by losers alive. The sim side is in m52_nexus_stall_trace.js
("openings"). Research copy of s3_rates.py, all games and Worlds. Output: research/model/memory/m52_nexus_open_real.json.
usage (repo root): python -I research/memory/m52_nexus_open_real.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
from m21_fight_window import game_objects

OUT = config.MODEL_DIR / "memory"
QS = [.1, .25, .5, .75, .9]
qq = lambda a: [round(float(v), 1) for v in np.quantile(a, QS)] if len(a) else None

def openings(ns, DEAD):
    ev, info = ns["ev"], ns["info"]; rows = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        objs = game_objects(d); nx = [o for o in objs if o[2] == "nexus"]; tN = nx[0][0] if nx else float(info.loc[g].len); wN = nx[0][1] if nx else None
        dd = DEAD.get(g, {"blue": [], "red": []})
        for s in ("blue", "red"):
            o_ = "red" if s == "blue" else "blue"
            ih = [o[0] for o in objs if o[1] == s and o[2] == "inhib"]; nt = [o[0] for o in objs if o[1] == s and o[2] == "nxt"]
            if not ih or len(nt) < 2: continue
            isopen = lambda t: any(t - 300 < x < t for x in ih) and sum(1 for x in nt if t - 180 < x < t) >= 2
            prev = False; t = 1.0
            while t <= tN:
                op = isopen(t)
                if op and not prev:
                    te = t
                    while te <= tN and isopen(te): te += 1
                    opener = max(x for x in ih + nt if x < t)
                    back = sorted(e for a, e in dd[o_] if a <= opener < e)
                    rows.append({"split": info.loc[g].split, "losers_alive": 5 - min(5, dead_at(dd[o_], opener)), "winners_alive": 5 - min(5, dead_at(dd[s], opener)),
                                 "all_back_s": (back[-1] - opener) if back else 0.0, "fell": wN == s and te >= tN, "open_s": te - t})
                prev = op; t += 1
    return rows

def summ(R):
    n = len(R)
    if not n: return None
    la = [r["losers_alive"] for r in R]
    return {"openings": n, "Nexus fell while open (share)": round(sum(r["fell"] for r in R) / n, 3),
            "losers alive at the opener (share 0..5)": [round(la.count(k) / n, 3) for k in range(6)],
            "Nexus fell while open, by losers alive 0..5 (openings, share)": [[la.count(k), round(sum(r["fell"] for r in R if r["losers_alive"] == k) / max(1, la.count(k)), 3)] for k in range(6)],
            "s until losers all back at the opener (q10..90)": qq([r["all_back_s"] for r in R]),
            "winners alive at the opener (share 0..5)": [round([r["winners_alive"] for r in R].count(k) / n, 3) for k in range(6)]}

def main():
    with Run("memory_nexus_open_real", params={"copy": "research"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m52"); info, ev = ns["info"], ns["ev"]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        rows = openings(ns, DEAD)
        R = {"source": "research/memory/m52_nexus_open_real.py (1 Dec 2026 AEST)", "deaths matched to the file's XP": matched,
             "all games": summ(rows), "split worlds": summ([r for r in rows if r["split"] == "worlds"])}
        run.result("all games: Nexus fell while open", R["all games"]["Nexus fell while open (share)"])
        run.save_json(OUT / "m52_nexus_open_real.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
