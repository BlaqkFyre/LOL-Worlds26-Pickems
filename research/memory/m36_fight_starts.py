"""When fights start, against dead players and an open base, real (29 Nov 2026 AEST; Luke: "Cont", after m35 found real sieges finish
while defenders are still dead and the sim's fight count reads neither). The sim side is m36_fight_starts_sim.js (same reading).
  slices    every 10 s of a game (gol.gg timelines, research copy) at least 20 s after the last kill (so a kill in the slice starts a new
            fight, m21's 20 s grouping), from minute 14 on.
  state     at the slice start: players dead on each side (official timers, push_common.dead_intervals); the side with fewer dead is
            "ahead" (dead edge 0, 1, 2, 3+); the ahead side's structures left to the enemy Nexus (none = no lane open, 3, 2, 0-1).
            Dead edge 0 has no ahead side: its base state is the better of the two sides'.
  counts    per dead edge x base state: slices, fight starts per 10 s (a kill in the slice), and for edge 1+ the share of those fights the
            ahead side wins (more kills); by split (all, from 1 Sep, Worlds).
Output: research/model/memory/m36_fight_starts.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m36_fight_starts.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
import m21_fight_window as F

OUT = config.MODEL_DIR / "memory"
SL, GAP, FROM = 10.0, 20.0, 14 * 60

def left_at(mine, t):
    """structures left to the enemy Nexus for the side whose takes are `mine`, at t (None while no lane is open)"""
    pre = [o for o in mine if o[0] < t]
    if not any(o[2] == "T3" for o in pre): return None
    inh = any(o[2] == "inhib" and t - 300 < o[0] for o in pre); nxd = min(2, sum(1 for o in pre if o[2] == "nxt" and t - 180 < o[0]))
    return (2 - nxd) + (0 if inh else 1)
def bstate(L): return "no lane open" if L is None else "3 left" if L == 3 else "2 left" if L == 2 else "0-1 left"
RANK = {"no lane open": 0, "3 left": 1, "2 left": 2, "0-1 left": 3}

def rows(ns, DEAD):
    ev, info = ns["ev"], ns["info"]; out = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; glen = float(gi.len); objs = F.game_objects(d); dd = DEAD.get(g, {"blue": [], "red": []})
        mine = {s: [o for o in objs if o[1] == s] for s in ("blue", "red")}
        k = d[d.type == "kill"]; kt, ks = k.t.values.astype(float), k.side.values
        grp = np.cumsum(np.r_[True, np.diff(kt) > GAP]) if len(kt) else np.array([], int)
        t = FROM
        while t + SL <= glen:
            prev = kt[kt < t]
            if len(prev) and t - prev[-1] < GAP: t += SL; continue
            db, dr = dead_at(dd["blue"], t), dead_at(dd["red"], t); edge = abs(db - dr)
            if edge: ah = "blue" if db < dr else "red"; bs = bstate(left_at(mine[ah], t))
            else: ah = None; bs = max((bstate(left_at(mine[s], t)) for s in ("blue", "red")), key=RANK.get)
            m = (kt >= t) & (kt < t + SL); start = bool(m.any()); win = None
            if start and ah:
                gi_ = grp[np.flatnonzero(m)[0]]; fk = ks[grp == gi_]; nb, nr = int((fk == "blue").sum()), int((fk == "red").sum())
                win = None if nb == nr else (("blue" if nb > nr else "red") == ah)
            out.append((gi.split, min(edge, 3), bs, start, win))
            t += SL
    return out

def table(R):
    T = {}
    for e in (0, 1, 2, 3):
        for bs in RANK:
            q = [r for r in R if r[1] == e and r[2] == bs]
            if not q: continue
            st = [r for r in q if r[3]]; w = [r[4] for r in st if r[4] is not None]
            T[f"dead edge {e if e < 3 else '3+'}, {bs}"] = {"slices": len(q), "fight starts per 10 s": round(len(st) / len(q), 4),
                                                           "ahead side wins (share of decided)": round(float(np.mean(w)), 3) if (e and w) else None, "fights": len(st)}
    return T

def main():
    with Run("memory_fight_starts", params={"slice_s": SL, "gap_s": GAP, "from_s": FROM, "split": config.SPLIT, "copy": "research"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m36"); DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT)
        Rw = rows(ns, DEAD)
        R = {"source": "research/memory/m36_fight_starts.py (29 Nov 2026 AEST)", "deaths matched": matched, "games": len(ns["info"]),
             "all": table(Rw), "from 1 Sep": table([r for r in Rw if r[0] == "test"]), "Worlds": table([r for r in Rw if r[0] == "worlds"])}
        run.result("all", R["all"]); run.save_json(OUT / "m36_fight_starts.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
