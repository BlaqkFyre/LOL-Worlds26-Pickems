"""Assists in real kills by game phase, ADCs looked at closely (3 Dec 2026 AEST; Luke: "Keep A, fix sim ADCs").
The sim's winning ADCs rate below real ones (m66) because they get fewer assists (Worlds winners 6.5 v 6.9), lower kill participation
(64% v 69%) and less vision; their kills match. Assists per kill are low for every role (sim winners 2.25 v 2.42 at Worlds). This
measures real assists by minute band so the sim (research/pog/m68_assists_sim.js, same bands) can show where it falls short.
Real: gol.gg timelines (data.timelines(); kill events with killer and assisting champions), roles from the Oracle's Elixir file
(data.roles), every matched game and Worlds alone. Per band (minutes 0-10, 10-15, 15-20, 20-25, 25-30, 30-35, 35+), by role of the
killing side: kills, assists per kill, share of kills with no assist, and each role's involvement (killer or assist) per team kill.
A kill with no assist list is a solo kill (6.2% of kills).
Output: research/model/pog/m68_assists.json ("real").
usage (repo root): python -I research/pog/m68_assists_real.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run

ROLES = ["top", "jng", "mid", "bot", "sup"]
BANDS = [(0, 10), (10, 15), (15, 20), (20, 25), (25, 30), (30, 35), (35, 99)]

def main():
    with Run("pog_assists_real", params={"bands": BANDS}, inputs=[config.TL_MATCH, config.TL_EVENTS, config.OE_CSV]) as run:
        tm, ev, _ = data.timelines()
        o = data.oe(["gameid", "league", "date", "position", "champion", "side"]); RL = data.roles(o)
        key = data.key
        k = ev[ev.type == "kill"].copy(); k["assists"] = k.assists.fillna("")   # no assist list = a solo kill (checked: 6.2% of kills)
        wl = set(tm.loc[tm.league == "WLDs", "gameid"])
        def summ(K):
            out = {}
            for lo, hi in BANDS:
                x = K[(K.t >= lo * 60) & (K.t < hi * 60)]; n = 0; a = 0; solo = 0; inv = {r: 0 for r in ROLES}; miss = 0
                for g, kc, ast in zip(x.gameid, x.champ, x.assists):
                    ks = RL.get((g, key(kc))); al = [RL.get((g, key(c))) for c in str(ast).split("|") if c]
                    if ks is None or any(v is None for v in al): miss += 1; continue
                    n += 1; a += len(al); solo += len(al) == 0; inv[ks[0]] += 1
                    for r_, _ in set(al): inv[r_] += 1
                out[f"{lo}-{hi if hi < 99 else ''} min"] = {"kills": n, "assists per kill": round(a / max(1, n), 3), "no-assist share": round(solo / max(1, n), 3),
                    "involvement per team kill": {r: round(inv[r] / max(1, n), 3) for r in ROLES}, "kills dropped (role not matched)": miss}
            return out
        R = {"source": "research/pog/m68_assists_real.py (3 Dec 2026 AEST)", "real, every matched game": summ(k), "real, Worlds": summ(k[k.gameid.isin(wl)])}
        run.result("Worlds 20-25 assists per kill", R["real, Worlds"]["20-25 min"]["assists per kill"])
        run.save_json(config.MODEL_DIR / "pog" / "m68_assists.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
