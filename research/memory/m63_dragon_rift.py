"""Dragon rift rule in real games (3 Dec 2026 AEST; Luke: "research 1 2 3 and fix what you can", item 3).
Question: is the rift element (the third elemental dragon and every one after it) always a new element, different from the first
two? The engine (js/sim-engine.js) keeps the first two different but draws the rift element from all six, so in the AL v HLE export
G1 went Cloud, Mountain, Cloud and G2 Mountain, Cloud, Mountain.
The Oracle's Elixir file has each team's count by element, not the order. Per game (both teams' "team" rows summed, games with no
"dragons (type unknown)"): with E elemental dragons, the rule "first two differ, third new, all later = third" means
  E = 3: three elements, one each;  E >= 4: three elements, counts (E - 2, 1, 1).
The engine's rule allows E >= 3 games with only two elements (rift = one of the first two). Counts every pattern seen.
Also the rift element's share by element (E >= 4 games, where the rift element is the one with E - 2), for the draw if the rule holds.
Major leagues and Worlds (config's league list), every 2026 game in the file; also Worlds alone.
Output: research/model/memory/m63_dragon_rift.json.
usage (repo root): python -I research/memory/m63_dragon_rift.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
from collections import Counter
from lib import config, data
from lib.runlog import Run

EL = ["infernals", "mountains", "clouds", "oceans", "chemtechs", "hextechs"]

def main():
    with Run("memory_dragon_rift", params={}, inputs=[config.OE_CSV]) as run:
        o = data.oe(["gameid", "league", "date", "position", "elementaldrakes", "dragons (type unknown)"] + EL)
        t = o[o.position == "team"].copy()
        g = t.groupby("gameid").agg({**{c: "sum" for c in EL + ["elementaldrakes", "dragons (type unknown)"]}, "league": "first", "date": "first"})
        R = {"source": "research/memory/m63_dragon_rift.py (3 Dec 2026 AEST)", "file games (team rows)": int(len(g))}
        def summ(G):
            G = G[(G["dragons (type unknown)"] == 0) & (G[EL].sum(axis=1) == G.elementaldrakes)]
            out = {"games with types known": int(len(G))}
            pat = Counter(); fit = Counter(); rift = Counter()
            for _, r in G.iterrows():
                E = int(r.elementaldrakes); cnt = sorted([int(r[c]) for c in EL if r[c] > 0], reverse=True)
                if E < 3: continue
                pat[f"E={E}: {cnt}"] += 1
                ok = len(cnt) == 3 and cnt[1] == 1 and cnt[2] == 1 and cnt[0] == E - 2
                fit["fits: third new, later = third" if ok else "does not fit"] += 1
                if len(cnt) == 2: fit["only two elements (rift = one of the first two)"] += 1
                if ok and E >= 4: rift[[c for c in EL if r[c] == E - 2][0]] += 1
            out["games with 3+ elemental dragons"] = int(sum(pat.values()))
            out["rule check"] = dict(fit)
            out["patterns (count)"] = dict(sorted(pat.items(), key=lambda kv: -kv[1]))
            n = sum(rift.values())
            out["rift element share, E >= 4 games that fit (n)"] = [{k: round(v / n, 3) for k, v in sorted(rift.items(), key=lambda kv: -kv[1])}, n] if n else None
            return out
        maj = g[g.league.isin(sorted(config.MAJOR))]
        R["every league"] = summ(g)
        R["major leagues and Worlds"] = summ(maj)
        R["Worlds (from 1 Oct)"] = summ(g[(g.league == "WLDs") & (g.date >= "2026-10-01")])
        run.result("every league: rule check", R["every league"]["rule check"])
        run.save_json(config.MODEL_DIR / "memory" / "m63_dragon_rift.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
