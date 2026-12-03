"""Time between a team's back-to-back objective takes, by where the two objectives are (3 Dec 2026 AEST; Luke: "research 1 2 3 and
fix what you can", item 2). In the AL v HLE export (G3) HLE took the top inhibitor tower at 32:41, the mid inhibitor tower at 32:45
and Baron at 32:51: the sim's take times have real gaps but no map positions. This measures the real gaps by pair class, so the sim
(research/memory/m64_take_gaps_sim.js, same classes) can be set against them.
Real: gol.gg timelines (every matched game, data.timelines()); a team's objective takes in time order (towers, inhibitors, Nexus,
dragon / elder, Baron, Herald, grubs; plates and kills left out); each pair of the same team's consecutive takes at most 60 s apart
(the chain rule used since m21) is put in one class:
  same lane, next structure   T1 > T2 > T3 > inhibitor in one lane
  base, other lane            T3 or inhibitor in one lane, then T3 or inhibitor in another
  inhibitor > nexus tower, nexus tower > nexus tower, nexus tower > Nexus, inhibitor > Nexus
  base > Baron, Baron > base, base > dragon, dragon > base   (base = T3, inhibitor, nexus tower)
  outer > Baron, Baron > outer, outer > dragon, dragon > outer  (outer = T1, T2)
  other
Per class: pairs, pairs per game, seconds q10 / q25 / q50 / q75 / q90, share under 5 / 10 / 20 s.
Output: research/model/memory/m64_take_gaps.json (the "real" block; the sim script adds nothing here).
usage (repo root): python -I research/memory/m64_take_gaps.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np
from collections import defaultdict
from lib import config, data
from lib.runlog import Run

CHAIN = 60
QS = [.1, .25, .5, .75, .9]

def obj(ty, de):
    """(kind, lane, tier) or None"""
    de = str(de)
    if ty == "tower":
        if "NEXUS" in de: return ("nxt", None, 4)
        tier, lane = de.split()[:2]; return ("tower", lane, int(tier[1]))
    if ty == "inhib": return ("inhib", de.split()[-1] if de and de != "nan" else None, 4)
    if ty == "nexus": return ("nexus", None, 5)
    if ty == "dragon": return ("dragon", None, None)
    if ty in ("baron", "herald", "grub"): return (ty, None, None)
    return None

def cls(a, b):
    base = lambda o: o[0] in ("inhib", "nxt") or (o[0] == "tower" and o[2] == 3)
    outer = lambda o: o[0] == "tower" and o[2] in (1, 2)
    lanep = lambda o: o[0] == "inhib" or (o[0] == "tower" and o[2] == 3)
    if a[0] in ("tower", "inhib") and b[0] in ("tower", "inhib") and a[1] and a[1] == b[1]:
        ra = a[2] if a[0] == "tower" else 4; rb = b[2] if b[0] == "tower" else 4
        if rb == ra + 1: return "same lane, next structure"
    if lanep(a) and lanep(b) and a[1] and b[1] and a[1] != b[1]: return "base, other lane"
    if a[0] == "inhib" and b[0] == "nxt": return "inhibitor > nexus tower"
    if a[0] == "nxt" and b[0] == "nxt": return "nexus tower > nexus tower"
    if a[0] == "nxt" and b[0] == "nexus": return "nexus tower > Nexus"
    if a[0] == "inhib" and b[0] == "nexus": return "inhibitor > Nexus"
    for k, nm in (("baron", "Baron"), ("dragon", "dragon")):
        if base(a) and b[0] == k: return f"base > {nm}"
        if a[0] == k and base(b): return f"{nm} > base"
        if outer(a) and b[0] == k: return f"outer > {nm}"
        if a[0] == k and outer(b): return f"{nm} > outer"
    return "other"

def summ(G, games):
    out = {}
    for k in sorted(G, key=lambda k: -len(G[k])):
        x = np.array(G[k])
        out[k] = {"pairs": int(len(x)), "per game": round(len(x) / games, 3), "s q10..q90": [round(float(v), 1) for v in np.quantile(x, QS)],
                  "share under 5 / 10 / 20 s": [round(float((x < c).mean()), 3) for c in (5, 10, 20)]}
    return out

def main():
    with Run("memory_take_gaps", params={"chain_s": CHAIN}, inputs=[config.TL_MATCH, config.TL_EVENTS, config.OE_CSV]) as run:
        tm, ev, _ = data.timelines()
        ev = ev[ev.type.isin(["tower", "inhib", "nexus", "dragon", "baron", "herald", "grub"])].sort_values(["gameid", "t"])
        G, GW, games, gw = defaultdict(list), defaultdict(list), 0, 0
        wl = set(tm.loc[tm.league == "WLDs", "gameid"])
        for g, d in ev.groupby("gameid"):
            games += 1; isw = g in wl; gw += isw
            for side, ds in d.groupby("side"):
                os_ = [(float(t), obj(ty, de)) for t, ty, de in zip(ds.t, ds.type, ds.detail)]
                os_ = [x for x in os_ if x[1] is not None]
                for (t0, a), (t1, b) in zip(os_, os_[1:]):
                    if t1 - t0 > CHAIN: continue
                    c = cls(a, b); G[c].append(t1 - t0)
                    if isw: GW[c].append(t1 - t0)
        R = {"source": "research/memory/m64_take_gaps.py (3 Dec 2026 AEST)", "chain_s": CHAIN, "games": games, "Worlds games": gw,
             "inhibitor details seen": sorted(map(str, ev.loc[ev.type == "inhib", "detail"].unique()))[:10],
             "real, every matched game": summ(G, games), "real, Worlds": summ(GW, gw)}
        run.result("base > Baron pairs, share under 10 s", R["real, every matched game"].get("base > Baron", {}).get("share under 5 / 10 / 20 s"))
        run.save_json(config.MODEL_DIR / "memory" / "m64_take_gaps.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
