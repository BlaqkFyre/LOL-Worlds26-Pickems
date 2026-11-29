"""Why open bases don't end games: won fights with the base open, real (29 Nov 2026 AEST; Luke: "Yes, measure it"). The sim side is
m33_open_base_sim.js (same reading: the window record's structures left at the fight's start, players alive at its last kill, what it took).
  fights    m21's won fights (gol.gg timelines, research copy), with the winner's structures left to the enemy Nexus at the fight's start
            (0-3: nexus towers standing + 1 if no inhibitor is down; none while no lane is open), players alive on each side at the
            fight's last kill, and the window's takes. Censored fights (the game ended in the other side's base race) are left out.
  counts    per structures left x alive edge (own - enemy: 3+, 1-2, 0 or behind): won fights, share ending in the Nexus, share taking any
            base structure, share taking nothing; won fights with the base open per game; by split (train, from 1 Sep, Worlds, all).
Output: research/model/memory/m33_open_base_fights.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m33_open_base_fights.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals
import m21_fight_window as F

OUT = config.MODEL_DIR / "memory"
EDGE = lambda d: "ahead 3+" if d >= 3 else "ahead 1-2" if d >= 1 else "even or behind"
BASEK = {"inhib", "nxt", "nexus"}

def table(Fd, games):
    R = {"games": int(games), "won fights": len(Fd)}
    op = Fd[Fd.left.notna()]
    R["won fights with the base open per game"] = round(len(op) / games, 3)
    R["by structures left"] = {}
    for L in (0, 1, 2, 3):
        q = op[op.left == L]
        if not len(q): continue
        r = {"fights": len(q), "Nexus": round(float(q.took.map(lambda t: "nexus" in t).mean()), 3),
             "any base structure": round(float(q.took.map(lambda t: bool(BASEK & set(t))).mean()), 3), "nothing": round(float(q.took.map(lambda t: len(t) == 0).mean()), 3)}
        for e in ("ahead 3+", "ahead 1-2", "even or behind"):
            qe = q[(q.own_alive - q.enemy_alive).map(EDGE) == e]
            if len(qe): r[e] = [len(qe), round(float(qe.took.map(lambda t: "nexus" in t).mean()), 3)]
        R["by structures left"][str(L)] = r
    return R

def main():
    with Run("memory_open_base_fights", params={"split": config.SPLIT, "chain_s": F.CHAIN, "copy": "research"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m33"); DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT)
        _, Fd, _, _ = F.window_rows(ns, DEAD); Fd = Fd[~Fd.censored]
        info = ns["info"]; R = {"source": "research/memory/m33_open_base_fights.py (29 Nov 2026 AEST)", "deaths matched": matched,
                                "fight-start reading": "structures left at the fight's start (m21 State.avail at t0); alive at the last kill"}
        for s in ("train", "test", "worlds", "all"):
            q = Fd if s == "all" else Fd[Fd.split == s]
            ng =int((info.split == s).sum()) if s != "all" else len(info)
            R[s] = table(q, ng)
        run.result("worlds by structures left", R["worlds"]["by structures left"])
        run.save_json(OUT / "m33_open_base_fights.json", R)
        print(json.dumps(R, indent=1, default=str))

if __name__ == "__main__":
    main()
