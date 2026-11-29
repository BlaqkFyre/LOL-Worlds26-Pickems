"""Kill shape, real (29 Nov 2026 AEST; Luke: "Kill part, also wary of high kill vs super low kill games ... Also check real vs sim for role
kill share"). The sim side is m44_kill_shape_sim.js (same measures from each game's box score).
  games    the Oracle's Elixir file (data.oe: Worlds rows before 1 Oct dropped), three groups: Worlds 2026; major leagues from 1 Sep (not
           Worlds); major leagues all 2026 (config.MAJOR).
  per game total kills (quantiles; share of games with 15 or fewer, 40 or more); winner and loser kills; loser on 3 or fewer; either
           team on 3 or fewer; won by 15+; the winner's share of kills; the loser with more kills.
  per role (winners and losers): share of the team's kills, kill participation ((K + A) / team kills), share of the team's deaths,
           assists per team kill (team), all from the player rows.
  by game kills  kill participation by role in low-kill (20 or fewer), middle and high-kill (35 or more) games.
Output: research/model/memory/m44_kill_shape.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m44_kill_shape.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run

OUT = config.MODEL_DIR / "memory"
QS = [.1, .25, .5, .75, .9]; POS = ["top", "jng", "mid", "bot", "sup"]
r3 = lambda x: round(float(x), 3)

def shape(o):
    P = o[o.position.isin(POS)].copy(); T = o[o.position == "team"]
    tk = T.set_index(["gameid", "side"]).kills; td = T.set_index(["gameid", "side"]).deaths
    G = T.pivot_table(index="gameid", columns="result", values="kills", aggfunc="first").dropna(); G.columns = ["kl", "kw"]
    tot = G.kw + G.kl; mg = G.kw - G.kl; n = len(G)
    R = {"games": n, "kills per game (10/25/50/75/90%)": [r3(v) for v in np.quantile(tot, QS)], "kills per game (mean)": r3(tot.mean()),
         "games with 15 or fewer kills": r3((tot <= 15).mean()), "games with 40 or more kills": r3((tot >= 40).mean()),
         "kill margin (10/25/50/75/90%)": [r3(v) for v in np.quantile(mg.abs(), QS)], "loser kills (10/25/50/75/90%)": [r3(v) for v in np.quantile(G.kl, QS)],
         "winner kills (10/25/50/75/90%)": [r3(v) for v in np.quantile(G.kw, QS)],
         "games with the loser on 3 kills or fewer": r3((G.kl <= 3).mean()), "games with the loser on 1 kill or fewer": r3((G.kl <= 1).mean()),
         "games won by 15+ kills": r3((mg >= 15).mean()), "winner's share of kills (mean)": r3((G.kw / tot.clip(lower=1)).mean()), "games the loser had more kills": r3((G.kl > G.kw).mean())}
    P["tk"] = [tk.get((g, s), np.nan) for g, s in zip(P.gameid, P.side)]; P["td"] = [td.get((g, s), np.nan) for g, s in zip(P.gameid, P.side)]
    P = P[P.tk > 0]
    for res, name in ((1, "winners"), (0, "losers")):
        q = P[P.result == res]
        R[f"kill share by role, {name}"] = {r: r3(q[q.position == r].kills.sum() / q[q.position == r].tk.sum()) for r in POS}
        R[f"kill participation by role, {name}"] = {r: r3(((q[q.position == r].kills + q[q.position == r].assists) / q[q.position == r].tk).mean()) for r in POS}
        R[f"death share by role, {name}"] = {r: r3(q[q.position == r].deaths.sum() / q[q.position == r].td.clip(lower=1).sum()) for r in POS}
        R[f"assists per team kill, {name}"] = r3(q.assists.sum() / q.drop_duplicates(["gameid", "side"]).tk.sum())
    P["tot"] = P.gameid.map(tot)
    for lo, hi, nm in ((0, 20, "20 or fewer"), (21, 34, "21-34"), (35, 999, "35 or more")):
        q = P[(P.tot >= lo) & (P.tot <= hi)]
        if len(q): R[f"kill participation by role, games with {nm} kills (both teams)"] = {"games": int(q.gameid.nunique()), **{r: r3(((q[q.position == r].kills + q[q.position == r].assists) / q[q.position == r].tk).mean()) for r in POS}}
    return R

def main():
    with Run("memory_kill_shape", params={"major": sorted(config.MAJOR), "worlds_from": config.WORLDS_FROM, "split": config.SPLIT}, inputs=[config.OE_CSV]) as run:
        o = data.oe(["gameid", "league", "date", "position", "side", "kills", "deaths", "assists", "result"])
        o = o[o.league.isin(config.MAJOR)]
        R = {"source": "research/memory/m44_kill_shape.py (29 Nov 2026 AEST)",
             "Worlds 2026": shape(o[o.league == "WLDs"]),
             "majors from 1 Sep (not Worlds)": shape(o[(o.league != "WLDs") & (o.date >= config.SPLIT)]),
             "majors 2026": shape(o)}
        run.result("Worlds kill participation, winners", R["Worlds 2026"]["kill participation by role, winners"])
        run.save_json(OUT / "m44_kill_shape.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
