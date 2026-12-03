"""Player ratings by role and result, real games (3 Dec 2026 AEST; Luke: "Player ratings", after two exports where a winning ADC was
rated lowest: AL v HLE G2 Hope 3.5 after a 19-2 win, G2 v DK G1 Smash 2.6).
The app's rating (since v50, js/sim-engine.js pogRating): the award model's full score (box-score weights + the role term; ADC -1.50,
mid -0.44, support -0.23, jungle +0.07 v top) as a percentile among real player-games of every role, / 10. Before v50 it was the
score without the role term as a percentile within the player's own role.
This applies both, with the app's own table (js/sim-tables.js SIM_TABLES.pog: weights, means, sds, 101 quantiles per role), to real
major-league player-games from 1 Sep (Worlds from 1 Oct), and reports by role and result: games, mean rating (app and within-role),
share under 3 and 5 or more, and the mean box score the rating reads (kills, deaths, assists, kill participation, damage share, CS lead
at 15, vision per minute). The sim side (research/pog/m66_ratings_sim.js) reports the same for app games; set side by side.
Output: research/model/pog/m66_ratings.json ("real" block).
usage (repo root): python -I research/pog/m66_ratings_real.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json, re
import numpy as np
from lib import config, data
from lib.runlog import Run

ROLES = ["top", "jng", "mid", "bot", "sup"]
COLS = {"kills": "k", "deaths": "d", "assists": "a", "kp": "kp", "damageshare": "dmgS", "csd15": "csd", "vspm": "vpm"}

def app_pog():
    s = (config.ROOT / "js" / "sim-tables.js").read_text(encoding="utf-8"); i = s.index('"pog":') + 6; d = 0; k = i
    while True:
        c = s[k]; d += c == "{"; d -= c == "}"
        if d == 0 and c == "}": break
        k += 1
    return json.loads(s[i:k + 1])

def pct(q, x): return float(np.interp(x, q, np.linspace(0, 100, 101)))

def main():
    with Run("pog_ratings_real", params={"from": "2026-09-01"}, inputs=[config.OE_CSV, config.ROOT / "js" / "sim-tables.js"]) as run:
        P = app_pog(); w = P["w"]; rt = {r: w.get("r_" + r, 0.0) for r in ROLES}
        o = data.oe(["gameid", "league", "date", "position", "result", "kills", "deaths", "assists", "teamkills", "damageshare", "csdiffat15", "vspm"])
        o = o[o.league.isin(sorted(config.MAJOR)) & o.position.isin(ROLES) & (o.date >= "2026-09-01") & ~((o.league == "WLDs") & (o.date < "2026-10-01"))].copy()
        o = o.dropna(subset=["kills", "deaths", "assists", "teamkills", "damageshare", "csdiffat15", "vspm"])
        o["kp"] = np.where(o.teamkills > 0, (o.kills + o.assists) / o.teamkills.clip(lower=1), 0.0); o["csd15"] = o.csdiffat15
        o["s"] = sum(w[c] * (o[c] - P["mean"][c]) / P["sd"][c] for c in COLS)
        o["app"] = [sum(pct(P["pct"][r], s + rt[p] - rt[r]) for r in ROLES) / 5 / 10 for s, p in zip(o.s, o.position)]
        o["own"] = [pct(P["pct"][p], s) / 10 for s, p in zip(o.s, o.position)]
        R = {"source": "research/pog/m66_ratings_real.py (3 Dec 2026 AEST)", "table cutoff": P["cutoff"], "player-games": int(len(o)), "by role and result": {}}
        for r in ROLES:
            for res, nm in ((1, "won"), (0, "lost")):
                x = o[(o.position == r) & (o.result == res)]
                R["by role and result"][f"{r} {nm}"] = {"n": int(len(x)), "app rating mean": round(float(x.app.mean()), 2), "within-role mean": round(float(x.own.mean()), 2),
                    "app: share under 3 | 5+": [round(float((x.app < 3).mean()), 3), round(float((x.app >= 5).mean()), 3)],
                    "box score mean (k, d, a, kp, dmgS, csd15, vspm)": [round(float(x[c].mean()), 3) for c in COLS]}
        R["all roles: winners | losers, app rating"] = [round(float(o[o.result == 1].app.mean()), 2), round(float(o[o.result == 0].app.mean()), 2)]
        run.result("bot won app mean", R["by role and result"]["bot won"]["app rating mean"])
        run.save_json(config.MODEL_DIR / "pog" / "m66_ratings.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
