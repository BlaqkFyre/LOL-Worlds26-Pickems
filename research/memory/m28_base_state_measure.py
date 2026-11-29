"""State-based base model, step 0 (real games): base takes by players alive (29 Nov 2026 AEST; plan research/memory/base-state-plan.md,
Luke: "Run"). Nothing is fitted; no app file is touched. The sim side of the same counts is m28_sim_trace.js (same definitions).
  games      gol.gg timelines, research copy of the inputs (s3_rates.py), by split: train (before 1 Sep), test (from 1 Sep), worlds.
  base take  a T3 tower, an inhibitor, a nexus tower or the Nexus, by the side taking it.
  path       window: inside one of the side's own won-fight windows (m23.window_spans: the fight's start to its last chained objective);
             chain: a later step of an outside chain (m25.outside_chains, B2's reading); start: the anchor of an outside chain (a base
             structure outside every window); other: none of these (e.g. a Nexus outside windows and chains).
  alive      players alive on each side at that second, from the official death timers (push_common.dead_intervals).
  per game   T3s, inhibitors, nexus towers (both sides); the loser takes a T3 after the winner's first T3 ("opens a lane back");
             seconds from the winner's first T3 and from the game's first inhibitor to the Nexus.
Output: research/model/memory/m28_base_state_measure.json and a run record.
usage (repo root): python -I research/memory/m28_base_state_measure.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
import m21_fight_window as F
import m23_window_outside as O
import m25_joint_replay as R5

OUT = config.MODEL_DIR / "memory"
BASEK = ("T3", "inhib", "nxt", "nexus")
QS = [.1, .25, .5, .75, .9]
qq = lambda a: [round(float(v), 1) for v in np.quantile(a, QS)] if len(a) else None

def measure(ns, DEAD):
    ev, info = ns["ev"], ns["info"]
    ch = {}
    for c in R5.outside_chains(ns):
        ch.setdefault((c["gid"], c["w"]), {"start": set(), "chain": set()})
        ch[(c["gid"], c["w"])]["start"].add(round(c["anchor"][0], 3)); ch[(c["gid"], c["w"])]["chain"].update(round(t, 3) for t in c["took_t"])
    takes, games = [], []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; win = gi.win; lose = "red" if win == "blue" else "blue"
        objs = F.game_objects(d); Fl = F.fights_of(d); sp = O.window_spans(objs, Fl); dd = DEAD.get(g, {"blue": [], "red": []})
        base = [o for o in objs if o[2] in BASEK]
        for t, w, k, _ in base:
            o = "red" if w == "blue" else "blue"; c = ch.get((g, w), {"start": set(), "chain": set()})
            path = "window" if any(s0 <= t <= s1 for s0, s1 in sp[w]) else "start" if round(t, 3) in c["start"] else "chain" if round(t, 3) in c["chain"] else "other"
            back = [e - t for s_, e in dd[o] if s_ <= t < e]
            takes.append({"split": gi.split, "kind": k, "path": path, "own": 5 - dead_at(dd[w], t), "enemy": 5 - dead_at(dd[o], t),
                          "all_back_s": max(back) if back else 0.0, "min": t / 60})
        cnt = {k: sum(1 for o in base if o[2] == k) for k in ("T3", "inhib", "nxt")}
        wt3 = [o[0] for o in base if o[1] == win and o[2] == "T3"]; nx = [o[0] for o in base if o[2] == "nexus"]; inh = [o[0] for o in base if o[2] == "inhib"]
        back_open = bool(wt3) and any(o[1] == lose and o[2] == "T3" and o[0] > wt3[0] for o in base)
        games.append({"split": gi.split, "len_min": float(gi.len) / 60, **cnt, "loser_opens_back": back_open,
                      "winner_T3_to_nexus_s": (nx[0] - wt3[0]) if (nx and wt3) else None, "inhib_to_nexus_s": (nx[0] - inh[0]) if (nx and inh) else None})
    return takes, games

def summarise(takes, games):
    R = {}
    for sp_ in ("train", "test", "worlds", "all"):
        T = [x for x in takes if sp_ == "all" or x["split"] == sp_]; G = [x for x in games if sp_ == "all" or x["split"] == sp_]
        if not G: R[sp_] = None; continue
        n = len(G); r = {"games": n, "length min (10/25/50/75/90%)": qq([x["len_min"] for x in G]),
                         "45+ min": round(sum(x["len_min"] >= 45 for x in G) / n, 3),
                         "per game (both sides)": {k: round(sum(x[k] for x in G) / n, 3) for k in ("T3", "inhib", "nxt")},
                         "loser opens a lane back (share of games)": round(sum(x["loser_opens_back"] for x in G) / n, 3),
                         "winner's first T3 to the Nexus s": qq([x["winner_T3_to_nexus_s"] for x in G if x["winner_T3_to_nexus_s"] is not None]),
                         "first inhibitor to the Nexus s": qq([x["inhib_to_nexus_s"] for x in G if x["inhib_to_nexus_s"] is not None])}
        r["base takes per game by path"] = {p: round(sum(x["path"] == p for x in T) / n, 3) for p in ("window", "start", "chain", "other")}
        r["base takes per game by kind and path"] = {k: {p: round(sum(x["path"] == p and x["kind"] == k for x in T) / n, 3) for p in ("window", "start", "chain", "other")} for k in BASEK}
        for p in ("window", "start", "chain", "other", "outside (start + chain + other)"):
            Tp = [x for x in T if (x["path"] != "window" if p.startswith("outside") else x["path"] == p)]
            if not Tp: continue
            r[f"{p}: takes, enemies alive 0-5 (share)"] = [len(Tp), [round(sum(x["enemy"] == a for x in Tp) / len(Tp), 3) for a in range(6)]]
            r[f"{p}: own alive 0-5 (share)"] = [round(sum(x["own"] == a for x in Tp) / len(Tp), 3) for a in range(6)]
            r[f"{p}: all 10 alive (share)"] = round(sum(x["own"] == 5 and x["enemy"] == 5 for x in Tp) / len(Tp), 3)
            r[f"{p}: alive edge own - enemy (mean)"] = round(float(np.mean([x["own"] - x["enemy"] for x in Tp])), 3)
        r["Nexus by path (count)"] = {p: sum(x["path"] == p and x["kind"] == "nexus" for x in T) for p in ("window", "start", "chain", "other")}
        R[sp_] = r
    return R

def main():
    with Run("memory_base_state_measure", params={"split": config.SPLIT, "chain_s": F.CHAIN, "copy": "research"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m28")
        DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT)
        takes, games = measure(ns, DEAD)
        R = {"source": "research/memory/m28_base_state_measure.py (29 Nov 2026 AEST)", "deaths matched": matched, "real": summarise(takes, games)}
        for s in ("test", "worlds"):
            if R["real"].get(s): run.result(f"{s} outside takes enemies alive", R["real"][s].get("outside (start + chain + other): takes, enemies alive 0-5 (share)"))
        run.save_json(OUT / "m28_base_state_measure.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
