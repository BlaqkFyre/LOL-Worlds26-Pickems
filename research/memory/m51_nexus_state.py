"""The Nexus and the losers' respawns, real (1 Dec 2026 AEST; Luke: "Yes, measure it", after the BLG v DK logs showed open bases left
standing while the winners kept taking other objectives at 5v5. The v58 window takes the Nexus only before the losers are all back).
For every real game's Nexus (gol.gg timelines, the research copy of s3_rates.py, as m21) at the second it falls:
  losers alive      the losers' players alive then (official death timers, as m17 / m21)
  last won fight    seconds since the last kill of the winners' last won fight (kills under 20 s apart, more kills wins, as m21)
  in the window     the Nexus falls in that fight's chain (m21: no fight started since, each winners' event within 60 s of the previous,
                    lane towers included)
  all back since    the losers were all alive at some second between that fight's last kill and the Nexus
  open time         seconds the Nexus was open before it fell (inhibitor down and no nexus tower standing, m21's state, counted back
                    second by second from the Nexus), and the seconds of it with all 5 losers alive
  stalls            seconds either side's Nexus stood open earlier in the game without falling (the same rule from inhibitor and nexus
                    tower times; an inhibitor back after 300 s, a nexus tower after 180 s)
Reported for all games and Worlds, by split. The sim side uses the same definitions on the app's play-by-play and death log
(m51_nexus_state_sim.js). Output: research/model/memory/m51_nexus_state.json.
usage (repo root): python -I research/memory/m51_nexus_state.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
from m21_fight_window import game_objects, State, fights_of, CHAIN

OUT = config.MODEL_DIR / "memory"
QS = [.1, .25, .5, .75, .9]
qq = lambda a: [round(float(v), 1) for v in np.quantile(a, QS)] if len(a) else None

def nexus_rows(ns, DEAD):
    ev, info = ns["ev"], ns["info"]; rows = []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        objs = game_objects(d); nx = [o for o in objs if o[2] == "nexus"]
        if not nx: continue
        tN, w = nx[0][0], nx[0][1]; o_ = "red" if w == "blue" else "blue"; dd = DEAD.get(g, {"blue": [], "red": []})
        alive = lambda s, t: 5 - min(5, dead_at(dd[s], t))
        F = [f for f in fights_of(d) if f[0] <= tN]
        won = [i for i, f in enumerate(F) if f[2] == w]
        r = {"gid": g, "split": info.loc[g].split, "losers_alive": alive(o_, tN), "winners_alive": alive(w, tN)}
        if won:
            i = won[-1]; t0, t1, _ = F[i]; nf = F[i + 1][0] if i + 1 < len(F) else 1e9
            anchor, inw = t1, False
            for ob in objs:
                if ob[1] != w or ob[0] < t0: continue
                if ob[0] >= nf or ob[0] - anchor > CHAIN: break
                if ob[2] == "nexus": inw = True; break
                anchor = max(anchor, ob[0])
            r.update(since_fight=tN - t1, in_window=inw, all_back_since=any(alive(o_, t) == 5 for t in np.arange(np.floor(t1) + 1, tN, 1.0)))
        else: r.update(since_fight=None, in_window=False, all_back_since=True)
        ST = State(objs); op = op5 = 0; t = tN - 1
        while t > 0 and ST.avail(w, t)[0]["nexus"]:
            op += 1; op5 += alive(o_, t) == 5; t -= 1
        r.update(open_s=op, open_all5_s=op5)
        # stalls: seconds either side's Nexus stood open (m21's rule, from inhibitor and nexus tower times only) outside the final open stretch
        st = 0
        for s in ("blue", "red"):
            ih = [ob[0] for ob in objs if ob[1] == s and ob[2] == "inhib"]; nt = [ob[0] for ob in objs if ob[1] == s and ob[2] == "nxt"]
            if not ih or len(nt) < 2: continue
            for t in np.arange(1.0, tN - (op if s == w else 0), 1.0):
                if any(t - 300 < x < t for x in ih) and sum(1 for x in nt if t - 180 < x < t) >= 2: st += 1
        r["stall_s"] = st
        rows.append(r)
    return rows

def summ(R):
    n = len(R)
    if not n: return None
    la = [r["losers_alive"] for r in R]; wf = [r for r in R if r["since_fight"] is not None]; op = [r["open_s"] for r in R]
    return {"games": n,
            "losers alive at the Nexus (share 0..5)": [round(la.count(k) / n, 3) for k in range(6)],
            "Nexus with all 5 losers alive (share)": round(la.count(5) / n, 3),
            "Nexus in a won-fight window (share)": round(sum(r["in_window"] for r in R) / n, 3),
            "losers all back since the winners' last won fight (share)": round(sum(r["all_back_since"] for r in R) / n, 3),
            "s since the winners' last won fight (q10, 25, 50, 75, 90)": qq([r["since_fight"] for r in wf]),
            "Nexus open s before it fell (q10, 25, 50, 75, 90)": qq(op),
            "Nexus open over 60 / 120 / 180 s (share)": [round(sum(x > c for x in op) / n, 3) for c in (60, 120, 180)],
            "open s with all 5 losers alive, games with any (share | q50 of those)": [round(sum(r["open_all5_s"] > 0 for r in R) / n, 3),
                                                                                       qq([r["open_all5_s"] for r in R if r["open_all5_s"] > 0])],
            "Nexus open earlier without falling: games with any (share | q50 s of those | share over 60 s)": [
                round(sum(r["stall_s"] > 0 for r in R) / n, 3), qq([r["stall_s"] for r in R if r["stall_s"] > 0]), round(sum(r["stall_s"] > 60 for r in R) / n, 3)]}

def main():
    with Run("memory_nexus_state", params={"chain_s": CHAIN, "copy": "research"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m51"); info, ev = ns["info"], ns["ev"]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        rows = nexus_rows(ns, DEAD)
        R = {"source": "research/memory/m51_nexus_state.py (1 Dec 2026 AEST)", "deaths matched to the file's XP": matched,
             "all games": summ(rows), **{f"split {s}": summ([r for r in rows if r["split"] == s]) for s in ("train", "test", "worlds")}}
        run.result("all games: Nexus with all 5 losers alive", R["all games"]["Nexus with all 5 losers alive (share)"])
        run.save_json(OUT / "m51_nexus_state.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
