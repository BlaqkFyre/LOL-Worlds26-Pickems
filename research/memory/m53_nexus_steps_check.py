"""The window model at the enemy Nexus, real v fitted, no sim (1 Dec 2026 AEST; Luke: "Yes, run the check to see what the numbers are for
when a real game nexus tower is down, and both nexus towers down"). m52 found the sim opens the Nexus and then often stops.
Every real won-fight window step (m21's rows: the step's moment, players alive, death timers, step, lead, v1, buffs, game time, what is
up; censored resets dropped, as the fit), for the steps where an inhibitor of the losers is down, by nexus towers down then (0, 1, 2 =
the Nexus up; m21's state at the step, the window's later takes left out: an inhibitor back after 300 s, a nexus tower after 180 s) and by losers alive (0-1, 2-3, 4-5):
  real      share of next = the Nexus, a nexus tower, something else, reset
  app       the app's model for the same steps, as js/sim-engine.js computes it: stage 1 (SIM_TABLES.window.stage1, plus the open-base
            shift SIM_TABLES.open.window_open when the winners' structures left at the fight's start are 1 or fewer) times stage 2
            (softmax over the options up), averaged over the steps
Games before the app cut (10 Nov; the rows the app tables were fitted on), and the Worlds games among them.
Output: research/model/memory/m53_nexus_steps_check.json.
usage (repo root): python -I research/memory/m53_nexus_steps_check.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, re
import numpy as np
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals
import m21_fight_window as m21

OUT = config.MODEL_DIR / "memory"
JS = config.ROOT / "js" / "sim-tables.js"

def app_tables():
    js = JS.read_text(encoding="utf-8")
    get = lambda k: json.loads(re.search(r"^window\.SIM_TABLES\." + k + r" = (\{.*\});\s*$", js, flags=re.M).group(1))
    return get("window"), get("open")

_feats, _State, LAST = m21.feats, m21.State, {}
class StateTagged(_State):
    """m21's state, also noting the winners' inhibitors and nexus towers down as m21 counts them (the window's later takes left out)"""
    def avail(self, w, t, extra=()):
        O = [o for o in self.objs if o[0] < t and o[1] == w] + [o for o in extra if o[1] == w]
        LAST.update(inh=any(o[2] == "inhib" and t - 300 < o[0] for o in O), nxd=min(2, sum(1 for o in O if o[2] == "nxt" and t - 180 < o[0])))
        return super().avail(w, t, extra)
def feats_tagged(gi, w, t, t1, j, dd, A, GD, g, bar_t, eld_t):
    f = _feats(gi, w, t, t1, j, dd, A, GD, g, bar_t, eld_t); f.update(_w=w, _t=t, _t1=t1, _inh=LAST.get("inh"), _nxd=LAST.get("nxd")); return f
m21.feats, m21.State = feats_tagged, StateTagged

def main():
    with Run("memory_nexus_steps_check", params={"app_cut": APP_CUT, "copy": "app"},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, JS, INP["app"]["v1"], INP["app"]["comp"]]) as run:
        FW, OT = app_tables(); S1, S2, WOa = FW["stage1"], FW["stage2"], OT["window_open"]
        S1o = {k: S1[k] + WOa["stage1_shift"].get(k, 0) for k in S1}
        S2o = {k: {c: S2[k][c] + WOa["stage2_shift"].get(k, {}).get(c, 0) for c in S2[k]} for k in S2}
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("app", tag="m53"); info, ev = ns["info"], ns["ev"]
        ns["ev"] = ev = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        S, Fd, _, _ = m21.window_rows(ns, DEAD)
        OBJ = {g: m21.game_objects(d) for g, d in ev.sort_values(["gid", "t"]).groupby("gid")}
        FT = {g: m21.fights_of(d) for g, d in ev.sort_values(["gid", "t"]).groupby("gid")}
        rows = []
        for r in S.to_dict("records"):
            w, g = r["_w"], r["gid"]; objs = OBJ[g]
            if not r["_inh"]: continue
            nxd = int(r["_nxd"])
            t0 = next((f[0] for f in FT[g] if abs(f[1] - r["_t1"]) < 1e-6), r["_t1"])
            left0 = _State(objs).avail(w, t0)[1]
            op = left0 is not None and left0 <= WOa["left_max"]
            s1, s2 = (S1o, S2o) if op else (S1, S2)
            st = min(2, int(r["step"]))
            x1 = (s1["intercept"] + s1["own_alive"] * r["own_alive"] + s1["enemy_alive"] * r["enemy_alive"] + s1["per_10s_until_first_back"] * r["first_back"] / 10
                  + s1["per_10s_until_all_back"] * r["all_back"] / 10 + s1["step 1"] * (st == 1) + s1["step 2+"] * (st >= 2) + s1["per_1k_lead"] * r["lead"]
                  + s1["per_v1_logit"] * r["z"] + s1["baron_buff"] * r["baron_buff"] + s1["elder_buff"] * r["elder_buff"] + s1["from 25"] * (r["min"] >= 25)
                  + s1["from 35"] * (r["min"] >= 35) + sum(s1["up_" + k] * r["up_" + k] for k in m21.OPT))
            p1 = 1 / (1 + np.exp(-x1))
            up = [k for k in m21.OPT if r["up_" + k]]
            u = np.array([s2[k]["intercept"] + s2[k]["per_alive_diff"] * (r["own_alive"] - r["enemy_alive"]) + s2[k]["per_10s_until_all_back"] * r["all_back"] / 10 for k in up])
            e = np.exp(u - u.max()); e /= e.sum(); pk = dict(zip(up, e))
            rows.append({"split": r["split"], "nxd": nxd, "la": int(r["enemy_alive"]), "y": r["y"], "open_shift": op,
                         "p_reset": 1 - p1, "p_nexus": p1 * pk.get("nexus", 0), "p_nxt": p1 * pk.get("nxt", 0)})
        def summ(R):
            n = len(R)
            if not n: return None
            real = {"Nexus": sum(r["y"] == "nexus" for r in R) / n, "nexus tower": sum(r["y"] == "nxt" for r in R) / n, "reset": sum(r["y"] == "reset" for r in R) / n}
            real["other"] = 1 - sum(real.values())
            app = {"Nexus": np.mean([r["p_nexus"] for r in R]), "nexus tower": np.mean([r["p_nxt"] for r in R]), "reset": np.mean([r["p_reset"] for r in R])}
            app["other"] = 1 - sum(app.values())
            return {"steps": n, "real": {k: round(float(v), 3) for k, v in real.items()}, "app": {k: round(float(v), 3) for k, v in app.items()},
                    "open-base shift used (share)": round(sum(r["open_shift"] for r in R) / n, 3)}
        LA = {"losers 0-1 alive": (0, 1), "losers 2-3 alive": (2, 3), "losers 4-5 alive": (4, 5)}
        def table(R):
            return {f"{k} nexus tower(s) down": {"all": summ([r for r in R if r["nxd"] == k]), **{b: summ([r for r in R if r["nxd"] == k and lo <= r["la"] <= hi]) for b, (lo, hi) in LA.items()}} for k in (0, 1, 2)}
        R = {"source": "research/memory/m53_nexus_steps_check.py (1 Dec 2026 AEST)", "deaths matched to the file's XP": matched,
             "window steps (all) | with an inhibitor down": [len(S), len(rows)], "games before the app cut": table(rows),
             "Worlds games before the app cut": table([r for r in rows if r["split"] == "worlds"])}
        run.result("2 down, all: real v app Nexus", [R["games before the app cut"]["2 nexus tower(s) down"]["all"]["real"]["Nexus"], R["games before the app cut"]["2 nexus tower(s) down"]["all"]["app"]["Nexus"]])
        run.save_json(OUT / "m53_nexus_steps_check.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
