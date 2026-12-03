"""Nexus push check, step 1: the options against real games, no sim (1 Dec 2026 AEST; Luke: "plan with me, i.e. after each fight, check for
the conditions that real life fights indicate a nexus push", then "try them all against real data, go with what represents that data
best"). m54: when a real window stops at an open Nexus the next kill comes in about 4 s and the Nexus falls 95% of the time.
Rows: every real won fight (m21: kills under 20 s apart, more kills wins) at the fight's last kill t1, with the winners' state then
(m21's State rule: an inhibitor down under 300 s, a nexus tower down under 180 s).
Triggers (B):  B0 an enemy T3 down at t1 (the inhibitor may stand; added after the first run: B1 explained 71.5% of real Nexus kills);
               B1 an enemy inhibitor down at t1;  B2 a nexus tower down at t1 (inside B1);  B3 the real Nexus kills no B1 push explains
               (pushes that start outside a won fight).
Rows: B0 fights (B1 and B2 inside them).
Labels (A), what "a push" is:
  A1  the winners' Nexus falls in the push chain: every event after t1 (kills of either side, objectives of either side) within 60 s of
      the previous one, fights included
  A2  the winners' Nexus falls before the losers dead at t1 are all back (official death timers, as m17 / m21)
  A3  the winners take a nexus tower or the Nexus in m21's window (their objectives, each within 60 s, until the next fight starts)
Check model: logistic (ridge 1, as m21) on the state at t1: nexus towers down (1, 2), inhibitors down, losers and winners alive, seconds
until the first and the last loser is back, gold lead, v1, Baron / Elder buff, game time (from 25, from 35); fitted on train (before 1
Sep), scored on test (from 1 Sep) and Worlds: log loss against the base rate, AUC, calibration by predicted band.
Reported per label: share of rows, Nexus within 60 s of t1 when the label is 1 and when 0 (how well "push" means "the Nexus falls"),
coverage (share of real Nexus kills that come inside a label-1 push of a trigger row), and for A1 the push's length and kills.
C (a push that fails): rows with A3 = 1 and A1 = 0 (the winners reached the nexus towers, the Nexus did not fall in the chain): who won
the next fight; when the defenders won it, the share of their windows that took an objective, against the same share for every won
fight by a side whose own base was open (C1: the defenders get a normal window), and the share where the attackers took anything more
in the 60 s after (C2: the attackers fall back with nothing).
Research copy of s3_rates.py. Output: research/model/memory/m55_push_check.json.
usage (repo root): python -I research/memory/m55_push_check.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np
from lib import config, data, fit
from lib.runlog import Run
from push_common import INP, DTJ, RATES, rates, dead_intervals, dead_at
from m21_fight_window import game_objects, fights_of, feats, State, OPT, CHAIN

OUT = config.MEMORY_OUT
QS = [.1, .25, .5, .75, .9]
qq = lambda a: [round(float(v), 1) for v in np.quantile(a, QS)] if len(a) else None
r3 = lambda x: round(float(x), 3)
XN = ["intercept", "1 nexus tower down", "2 nexus towers down", "inhibitors down", "losers alive", "winners alive", "per_10s_until_first_back",
      "per_10s_until_all_back", "per_1k_lead", "per_v1_logit", "baron_buff", "elder_buff", "from 25", "from 35"]
LAB = ["A1", "A2", "A3"]

def auc(y, p):
    y = np.asarray(y); p = np.asarray(p); n1 = y.sum(); n0 = len(y) - n1
    if not n1 or not n0: return None
    r = np.argsort(np.argsort(p)) + 1.0
    for v in np.unique(p):
        m = p == v
        if m.sum() > 1: r[m] = r[m].mean()
    return r3((r[y == 1].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))

def window_of(objs, w, t0, t1, nf):
    """m21's window: the winners' objectives from t0, each within 60 s of the previous event (lane towers included), before the next fight"""
    anchor, took = t1, []
    for ob in objs:
        if ob[1] != w or ob[0] < t0: continue
        if ob[0] >= nf or ob[0] - anchor > CHAIN: break
        took.append(ob); anchor = max(anchor, ob[0])
        if ob[2] == "nexus": break
    return took

def build(ns, DEAD):
    ev, info, GD = ns["ev"], ns["info"], ns["GD"]; rows, nexus_games, def_rows = [], [], []
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; objs = game_objects(d); F = fights_of(d); dd = DEAD.get(g, {"blue": [], "red": []}); ST = State(objs)
        K = d[d.type == "kill"]; kt, ks = K.t.values.astype(float), K.side.values
        evt = sorted([(float(t), "kill", s) for t, s in zip(kt, ks)] + [(o[0], o[2], o[1]) for o in objs])
        nx = [o for o in objs if o[2] == "nexus"]; tN, wN = (nx[0][0], nx[0][1]) if nx else (None, None)
        if nx: nexus_games.append({"gid": g, "split": gi.split, "t": tN, "w": wN, "by": {k: set() for k in LAB}})
        for i, (t0, t1, w) in enumerate(F):
            if w is None: continue
            o_ = "red" if w == "blue" else "blue"; nf = F[i + 1][0] if i + 1 < len(F) else 1e9
            mine = [o for o in objs if o[1] == w and o[0] < t1 + 1e-3]
            inh = sum(1 for L in ("TOP", "MID", "BOT") if any(o[2] == "inhib" and o[3] == L and t1 - 300 < o[0] for o in mine))
            nxd = min(2, sum(1 for o in mine if o[2] == "nxt" and t1 - 180 < o[0]))
            theirs = [o for o in objs if o[1] == o_ and o[0] < t1 + 1e-3]
            own_open = any(o[2] == "inhib" and t1 - 300 < o[0] for o in theirs)
            win = window_of(objs, w, t0, t1, nf)
            if own_open: def_rows.append({"kind": "own base open", "took": int(any(o[2] in OPT for o in win))})
            t3 = any(o[2] == "T3" for o in mine)
            if not inh and not t3: continue
            A, _ = ST.avail(w, t1 + 1e-3)
            f = feats(gi, w, t1, t1, 0, dd, A, GD, g, [o[0] for o in objs if o[1] == w and o[2] == "baron"], [o[0] for o in objs if o[1] == w and o[2] == "elder"])
            # A1: the push chain, fights included
            last, a1, kills_in, end = t1, False, {"winners": 0, "losers": 0}, t1
            for (t, k, s) in evt:
                if t <= t1: continue
                if t - last > CHAIN: break
                last = t; end = t
                if k == "kill": kills_in["winners" if s == w else "losers"] += 1
                if k == "nexus":
                    a1 = (s == w); break
            back = sorted(e for a, e in dd[o_] if a <= t1 < e)
            a2 = bool(tN is not None and wN == w and back and t1 < tN < back[-1])
            a3 = any(o[2] in ("nxt", "nexus") for o in win)
            soon = bool(tN is not None and wN == w and t1 < tN <= t1 + 60)
            r = {"gid": g, "split": gi.split, "t1": t1, "B1": inh >= 1, "B2": nxd >= 1, "A1": a1, "A2": a2, "A3": a3, "soon": soon,
                 "x": [1.0, float(nxd == 1), float(nxd == 2), float(inh), float(f["enemy_alive"]), float(f["own_alive"]), f["first_back"] / 10, f["all_back"] / 10,
                       f["lead"], f["z"], float(f["baron_buff"]), float(f["elder_buff"]), float(f["min"] >= 25), float(f["min"] >= 35)],
                 "push_s": (end - t1) if a1 else None, "push_kills": kills_in if a1 else None}
            if nx and wN == w:
                tier = "B2" if r["B2"] else "B1" if r["B1"] else "B0"
                if a1: nexus_games[-1]["by"]["A1"].add(tier)
                if a2: nexus_games[-1]["by"]["A2"].add(tier)
                if a3 and any(o[2] == "nexus" for o in win): nexus_games[-1]["by"]["A3"].add(tier)
            # C: the winners reached the nexus towers, the Nexus did not fall in the chain
            if a3 and not a1:
                nxt_f = next((F[j] for j in range(i + 1, len(F)) if F[j][0] > max([t1] + [o[0] for o in win]) and F[j][0] - t1 < 300), None)
                c = {"kind": "failed push", "next": None if not nxt_f else ("attackers" if nxt_f[2] == w else "defenders" if nxt_f[2] == o_ else "even")}
                if nxt_f and nxt_f[2] == o_:
                    j = F.index(nxt_f); nf2 = F[j + 1][0] if j + 1 < len(F) else 1e9
                    c["def_took"] = int(any(o[2] in OPT for o in window_of(objs, o_, nxt_f[0], nxt_f[1], nf2)))
                    c["att_more"] = int(any(o[1] == w and nxt_f[1] < o[0] <= nxt_f[1] + 60 for o in objs))
                def_rows.append(c)
            rows.append(r)
    return rows, nexus_games, def_rows

def score(rows, lab):
    tr = [r for r in rows if r["split"] == "train"]; X = np.array([r["x"] for r in tr]); y = np.array([float(r[lab]) for r in tr])
    b = fit.logistic(X, y, ridge=1.0)
    out = {"coef": dict(zip(XN, [round(float(v), 4) for v in b]))}
    for nm, sel in (("test", ["test"]), ("worlds", ["worlds"]), ("test + worlds", ["test", "worlds"])):
        H = [r for r in rows if r["split"] in sel]
        if not H: continue
        Xh = np.array([r["x"] for r in H]); yh = np.array([float(r[lab]) for r in H]); p = fit.sigmoid(Xh @ b)
        base = np.full(len(yh), y.mean())
        cal = []
        for lo, hi in ((0, .2), (.2, .4), (.4, .6), (.6, .8), (.8, 1.01)):
            m = (p >= lo) & (p < hi)
            if m.sum(): cal.append([f"{lo:.1f}-{min(hi, 1):.1f}", int(m.sum()), r3(p[m].mean()), r3(yh[m].mean())])
        out[nm] = {"rows": len(H), "real share": r3(yh.mean()), "log loss (model | train base rate)": [r3(fit.log_loss(yh, p)), r3(fit.log_loss(yh, base))],
                   "AUC": auc(yh, p), "calibration (band, rows, predicted, real)": cal}
    return out

def main():
    with Run("memory_push_check", params={"copy": "research", "chain_s": CHAIN, "ridge": 1.0},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, INP["research"]["v1"], INP["research"]["comp"]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        ns = rates("research", tag="m55"); info, ev = ns["info"], ns["ev"]
        DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
        rows, NG, DR = build(ns, DEAD)
        R = {"source": "research/memory/m55_push_check.py (1 Dec 2026 AEST)", "deaths matched to the file's XP": matched, "inputs": XN,
             "rows: B0 won fights with an enemy T3 down | of them B1 (an inhibitor down) | of them B2 (a nexus tower down)": [len(rows), sum(r["B1"] for r in rows), sum(r["B2"] for r in rows)],
             "real Nexus kills": len(NG)}
        for lab in LAB:
            L = {"share of rows (B0 | B1 | B2)": [r3(np.mean([r[lab] for r in rows])), r3(np.mean([r[lab] for r in rows if r["B1"]])), r3(np.mean([r[lab] for r in rows if r["B2"]]))],
                 "Nexus within 60 s of t1 (label 1 | label 0)": [r3(np.mean([r["soon"] for r in rows if r[lab]])), r3(np.mean([r["soon"] for r in rows if not r[lab]]))],
                 "coverage of real Nexus kills (trigger B0 | B1 | B2)": [r3(np.mean([bool(g["by"][lab]) for g in NG])), r3(np.mean([bool(g["by"][lab] & {"B1", "B2"}) for g in NG])), r3(np.mean([("B2" in g["by"][lab]) for g in NG]))],
                 "Worlds coverage (B0 | B1 | B2)": [r3(np.mean([bool(g["by"][lab]) for g in NG if g["split"] == "worlds"])), r3(np.mean([bool(g["by"][lab] & {"B1", "B2"}) for g in NG if g["split"] == "worlds"])), r3(np.mean([("B2" in g["by"][lab]) for g in NG if g["split"] == "worlds"]))],
                 "check, trigger B0": score(rows, lab), "check, trigger B1": score([r for r in rows if r["B1"]], lab), "check, trigger B2": score([r for r in rows if r["B2"]], lab)}
            R[lab] = L
        P = [r for r in rows if r["A1"]]
        R["A1 pushes: s from t1 to the Nexus (q10..90)"] = qq([r["push_s"] for r in P])
        R["A1 pushes: kills in the push, winners | losers (mean; share with any losers' kill)"] = [r3(np.mean([r["push_kills"]["winners"] for r in P])), r3(np.mean([r["push_kills"]["losers"] for r in P])), r3(np.mean([r["push_kills"]["losers"] > 0 for r in P]))]
        R["B3: real Nexus kills with no A1 push from a trigger row, B0 | B1 (share; Worlds share)"] = [r3(np.mean([not g["by"]["A1"] for g in NG])), r3(np.mean([not (g["by"]["A1"] & {"B1", "B2"}) for g in NG])), r3(np.mean([not g["by"]["A1"] for g in NG if g["split"] == "worlds"])), r3(np.mean([not (g["by"]["A1"] & {"B1", "B2"}) for g in NG if g["split"] == "worlds"]))]
        fp = [c for c in DR if c["kind"] == "failed push"]; ob = [c for c in DR if c["kind"] == "own base open"]
        nx_ = [c["next"] for c in fp if c["next"]]
        dw = [c for c in fp if c.get("next") == "defenders"]
        R["C: failed pushes (A3 1, A1 0)"] = {"rows": len(fp), "next fight within 300 s won by (attackers, defenders, even, none)": [r3(nx_.count(k) / max(1, len(fp))) for k in ("attackers", "defenders", "even")] + [r3(sum(c["next"] is None for c in fp) / max(1, len(fp)))],
            "defenders' window took an objective (share, rows)": [r3(np.mean([c["def_took"] for c in dw])) if dw else None, len(dw)],
            "every won fight by a side whose own base was open: window took an objective (share, rows)": [r3(np.mean([c["took"] for c in ob])) if ob else None, len(ob)],
            "attackers took anything in the 60 s after the defenders' win (share)": r3(np.mean([c["att_more"] for c in dw])) if dw else None}
        for lab in LAB: run.result(f"{lab} test+worlds (B1)", R[lab]["check, trigger B1"].get("test + worlds"))
        run.save_json(OUT / "m55_push_check.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
