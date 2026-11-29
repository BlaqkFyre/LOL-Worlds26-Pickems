"""Sim pass, real side: objectives per game (29 Nov 2026 AEST; Luke: "also do a pass on the sim, are games actually performing the way the
sim is meant to, are there bugs or things not working"). The sim side and the rule checks are m49_sim_audit.js.
  games   Oracle's Elixir team rows (data.oe), Worlds 2026 and majors 2026 (config.MAJOR).
  per game (both teams): dragons (elemental), elders, Barons, heralds, void grubs, towers, inhibitors; and the share of games with a soul
          (a team on 4+ dragons), with an elder, with 2+ Barons; first-blood minute quantiles are not in the file (no kill times), left out.
Output: research/model/memory/m49_objectives.json and a run record.
usage (repo root): python -I research/memory/m49_objectives.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run

OUT = config.MODEL_DIR / "memory"
COLS = ["dragons", "elders", "barons", "heralds", "void_grubs", "towers", "inhibitors"]

def per_game(o):
    T = o[o.position == "team"]; g = T.groupby("gameid")
    R = {"games": int(T.gameid.nunique())}
    for c in COLS: R[f"{c} per game"] = round(float(g[c].sum().mean()), 3)
    R["games with a soul (a team on 4+ dragons)"] = round(float((g.dragons.max() >= 4).mean()), 3)
    R["games with an elder"] = round(float((g.elders.sum() >= 1).mean()), 3)
    R["games with 2+ Barons"] = round(float((g.barons.sum() >= 2).mean()), 3)
    R["length min (10/25/50/75/90%)"] = [round(float(v), 1) for v in np.quantile(g.gamelength.first() / 60, [.1, .25, .5, .75, .9])]
    return R

def main():
    with Run("memory_objectives", params={"major": sorted(config.MAJOR)}, inputs=[config.OE_CSV]) as run:
        o = data.oe(["gameid", "league", "date", "position", "gamelength"] + COLS); o = o[o.league.isin(config.MAJOR)]
        R = {"source": "research/memory/m49_objectives.py (29 Nov 2026 AEST)", "Worlds 2026": per_game(o[o.league == "WLDs"]), "majors 2026": per_game(o)}
        run.result("Worlds", R["Worlds 2026"]); run.save_json(OUT / "m49_objectives.json", R); print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
