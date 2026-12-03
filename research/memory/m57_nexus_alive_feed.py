"""Defenders alive when the Nexus falls: the Worlds feed against m51's reading (1 Dec 2026 AEST; Luke: "check real data for Nexus falls with
all 5 defenders alive ... and with 4 defenders alive - this needs a little more work"). m51 counted the losers alive at the Nexus from
official death timers (estimated from each player's level); the whole-game Worlds feed (research/local/feed_full/, lib.feed.full()) has
each player's current health every frame, so it shows who was alive.
  health check  a player's death count goes up at a frame, and his health reads 0 at that frame or k frames later (shares by k; the
                first run found health reads 0 one frame after the death count in 89% of deaths, on the same frame in 50%)
  feed          the losers alive in the game's last frame (health above 0 and no death counted in the last 2 frames, so a defender
                killed in the final second counts as dead), and its time against the game's length (the Nexus second)
  m51           the same games' m51 reading (timelines matched by Oracle's Elixir game ID), game by game
Output: research/model/memory/m57_nexus_alive_feed.json.
usage (repo root): python -I research/memory/m57_nexus_alive_feed.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data, feed
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals
import m51_nexus_state as m51

OUT = config.MODEL_DIR / "memory"
HP, DEATHS = 6, 3   # frame fields: [gold, level, kills, deaths, assists, cs, current health, max health]

def main():
    with Run("memory_nexus_alive_feed", params={"copy": "research"}, inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES]) as run:
        G = feed.full()
        inc = 0; hpk = [0, 0, 0, 0]
        rows = []
        for g in G:
            P = g["P"]   # frames x 10 players x fields
            d = np.diff(P[:, :, DEATHS], axis=0) > 0
            fi, pi = np.nonzero(d); inc += len(fi)
            for k in range(4): hpk[k] += int(sum(P[f + 1 + k, q, HP] == 0 for f, q in zip(fi, pi) if f + 1 + k < len(P)))
            alive_at = lambda k, i: P[k, i, HP] > 0 and not (k >= 1 and P[k, i, DEATHS] > P[max(0, k - 2), i, DEATHS])
            lose = [i for i in range(10) if g["sides"][i] != g["winner"]]
            k10 = int(np.searchsorted(g["t"], g["t"][-1] - 10))
            rows.append({"gameid": g["gameid"], "alive": int(sum(alive_at(len(P) - 1, i) for i in lose)), "last_t": float(g["t"][-1]), "len": g["length"],
                         "alive_10s": int(sum(alive_at(k10, i) for i in lose))})
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(gg, str(p).lower()): (a, b, c, d) for gg, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m57"); info, ev = ns["info"], ns["ev"]
        DEAD, _ = dead_intervals(info, ev, XP, AVG, DT)
        M = {info.loc[r["gid"], "gameid"]: r["losers_alive"] for r in m51.nexus_rows(ns, DEAD)}
        n = len(rows); A = [r["alive"] for r in rows]
        both = [(r["alive"], M[r["gameid"]]) for r in rows if r["gameid"] in M]
        R = {"source": "research/memory/m57_nexus_alive_feed.py (1 Dec 2026 AEST)", "feed games": n,
             "health check: death increments, share with health 0 at the death frame and 1, 2, 3 frames later": [inc, [round(v / inc, 3) for v in hpk]],
             "last frame: seconds before the game's length (q10, 50, 90)": [round(float(v), 1) for v in np.quantile([r["len"] - r["last_t"] for r in rows], [.1, .5, .9])],
             "feed: losers alive at the last frame (share 0..5)": [round(A.count(k) / n, 3) for k in range(6)],
             "feed: losers alive 10 s before the last frame (share 0..5)": [round([r["alive_10s"] for r in rows].count(k) / n, 3) for k in range(6)],
             "games in both (feed and m51)": len(both),
             "same games: feed | m51, losers alive (share 0..5)": [[round([a for a, _ in both].count(k) / len(both), 3) for k in range(6)], [round([b for _, b in both].count(k) / len(both), 3) for k in range(6)]],
             "same games: m51 minus feed (share -2 or less, -1, 0, +1, +2 or more)": [round(sum((b - a) <= -2 for a, b in both) / len(both), 3), round(sum((b - a) == -1 for a, b in both) / len(both), 3),
                 round(sum(b == a for a, b in both) / len(both), 3), round(sum((b - a) == 1 for a, b in both) / len(both), 3), round(sum((b - a) >= 2 for a, b in both) / len(both), 3)]}
        run.result("feed losers alive shares", R["feed: losers alive at the last frame (share 0..5)"])
        run.save_json(OUT / "m57_nexus_alive_feed.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
