"""Kill shape, step 1: where the sim's flat kill rate comes from, real side (29 Nov 2026 AEST; plan research/memory/kill-shape-plan.md;
Luke: "Step 1 and continue kill shp first"). The sim side is m45_fight_rate_sim.js (same reading of the play-by-play).
  games    gol.gg timelines (data.timelines), all games; fights = kills under 20 s apart (m21 / m36).
  cells    game length (under 28, 28-33, 33-38, 38-45, 45+ min) x game minute (0-14, 14-20, 20-25, 25-30, 30-35, 35+): game-minutes,
           fights started per minute, kills per minute, kills per fight, share of fights with 1 kill, with 5+ kills;
           and by the absolute gold lead at the fight's minute (0-2k, 2-5k, 5-10k, 10k+): fights per minute, kills per fight, 1-kill share.
Output: research/model/memory/m45_fight_rate.json and a run record. No app file is touched.
usage (repo root): python -I research/memory/m45_fight_rate.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run

OUT = config.MODEL_DIR / "memory"
LEN = [(0, 28, "under 28"), (28, 33, "28-33"), (33, 38, "33-38"), (38, 45, "38-45"), (45, 999, "45+")]
MIN = [(0, 14, "0-14"), (14, 20, "14-20"), (20, 25, "20-25"), (25, 30, "25-30"), (30, 35, "30-35"), (35, 999, "35+")]
LEAD = [(0, 2, "0-2k"), (2, 5, "2-5k"), (5, 10, "5-10k"), (10, 999, "10k+")]
band = (lambda B, v: next(n for lo, hi, n in B if lo <= v < hi))

def main():
    with Run("memory_fight_rate", params={"fight_gap_s": 20}, inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD]) as run:
        tm, ev, gold = data.timelines()
        GD = gold[gold.kind == "gold"].assign(sv=lambda d: d.value * np.where(d.side == "blue", 1, -1)).groupby(["gid", "minute"]).sv.sum().to_dict()
        L = dict(zip(tm.gid, tm.len)); K = ev[ev.type == "kill"]
        cell, lead = {}, {}; games = 0
        for g, d in K.groupby("gid"):
            if g not in L or not L[g] or L[g] != L[g]: continue
            games += 1; glen = float(L[g]) / 60; lb = band(LEN, glen); kt = np.sort(d.t.values.astype(float))
            grp = np.cumsum(np.r_[True, np.diff(kt) > 20]) if len(kt) else np.array([], int)
            for mlo, mhi, mn in MIN:   # exposure: game-minutes in each minute band
                c = cell.setdefault((lb, mn), [0.0, 0, 0, 0, 0]); c[0] += max(0.0, min(glen, mhi) - mlo)
            for gi in np.unique(grp):
                ft = kt[grp == gi]; n = len(ft); m = ft[0] / 60; mn = band(MIN, m)
                c = cell[(lb, mn)]; c[1] += 1; c[2] += n; c[3] += n == 1; c[4] += n >= 5
                gd = GD.get((g, int(m)), np.nan)
                if gd == gd: z = lead.setdefault(band(LEAD, abs(gd) / 1000), [0, 0, 0]); z[0] += 1; z[1] += n; z[2] += n == 1
        # lead exposure: game-minutes by lead band (from the gold table)
        expo = {}
        for (g, mm), v in GD.items():
            if g in L and L[g] == L[g] and mm < float(L[g]) / 60 and v == v: b = band(LEAD, abs(v) / 1000); expo[b] = expo.get(b, 0) + 1
        R = {"source": "research/memory/m45_fight_rate.py (29 Nov 2026 AEST)", "games": games, "by game length x minute": {}, "by gold lead": {}}
        for (lb, mn), c in sorted(cell.items()):
            if c[0] < 1: continue
            R["by game length x minute"][f"{lb} | {mn}"] = {"game-minutes": round(c[0]), "fights per minute": round(c[1] / c[0], 3), "kills per minute": round(c[2] / c[0], 3),
                "kills per fight": round(c[2] / c[1], 2) if c[1] else None, "1-kill share": round(c[3] / c[1], 3) if c[1] else None, "5+ kill share": round(c[4] / c[1], 3) if c[1] else None}
        for b, z in lead.items():
            R["by gold lead"][b] = {"game-minutes": expo.get(b, 0), "fights per minute": round(z[0] / max(1, expo.get(b, 0)), 3), "kills per fight": round(z[1] / z[0], 2), "1-kill share": round(z[2] / z[0], 3)}
        run.result("games", games); run.save_json(OUT / "m45_fight_rate.json", R); print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
