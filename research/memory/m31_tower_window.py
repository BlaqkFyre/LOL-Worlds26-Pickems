"""Lane towers (T1-T3) as fight-window options: the fit (29 Nov 2026 AEST; plan research/memory/tower-window-plan.md; Luke: "Plan t1-3
idea and build if looks promising as I am afk").
  window    m21's window rows rebuilt with two more options: outer (a T1 or T2 of the side's enemy standing in some lane) and T3 (a lane
            whose T1 and T2 are down, T3 standing). Same won fights, same chain reading and spans (m21 already chained towers into the
            window, so window minutes are unchanged); stage 1 (take or reset), stage 2 (which) and take times refitted (m21.fit_window).
  segments  the per-minute lane-tower draw (segment_push_fight: does a tower push start in this lane this minute) refitted without the
            winners' window team-minutes (the engine then skips those), and the push sizes (segment_push size_dist) likewise.
            Port check: with nothing left out, the app copy's refit reproduces segment_push_fight in js/sim-tables.js.
  scores    research copy (fit before 1 Sep): window stage 1 / 2 held-out log loss v base share (m21's own scores); segments held-out log
            loss on the kept team-minutes, this refit v the table fitted on every minute.
Base push, monsters and outside chains stay as v56 (window minutes are unchanged, so m26's refits hold).
Output: research/model/memory/m31_tower_window.json (app block: SIM_TABLES.window.towers); --write-app writes the saved block into
js/sim-tables.js (inside the window block, the rest unchanged).
usage (repo root): python -I research/memory/m31_tower_window.py [--write-app]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, re
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals, ll
import m21_fight_window as F

OUT = config.MODEL_DIR / "memory"
OPT0, S1N0 = list(F.OPT), list(F.S1N)
OPT2 = OPT0 + ["outer", "T3"]
_avail0 = F.State.avail

def avail2(self, w, t, extra=()):
    A, left = _avail0(self, w, t, extra)
    mine = [o for o in [o for o in self.objs if o[0] < t] + list(extra) if o[1] == w]
    outer = {L: sum(1 for o in mine if o[2] == "outer" and o[3] == L) for L in F.LANES}; t3 = {o[3] for o in mine if o[2] == "T3"}
    A["outer"] = any(outer[L] < 2 for L in F.LANES)
    A["T3"] = any(outer[L] >= 2 and L not in t3 for L in F.LANES)
    return A, left

def with_towers(fn, *a):
    """run an m21 function with the two tower options switched on (module globals read at call time), then put m21 back"""
    F.OPT, F.S1N, F.State.avail = OPT2, S1N0[:-len(OPT0)] + [f"up_{k}" for k in OPT2], avail2
    try: return fn(*a)
    finally: F.OPT, F.S1N, F.State.avail = OPT0, S1N0, _avail0

def segments(ns, wms):
    SEG, SP, lf = ns["SEG"], ns["SPUSH"], ns["logit_fit"]; X = ns["XgF"]; y = lambda d: (d.push.values > 0).astype(float)
    names = list(ns["res"]["segment_push_fight"]["coef"].keys()); cS = ns["res"]["segment_push_fight"]["clear_fight_cutoff"]
    keep = np.array([(g, m, s) not in wms for g, m, s in zip(SEG.gid, SEG.m, SEG.side)]); tr = SEG[SEG.split == "train"]; trk = SEG[keep & (SEG.split == "train").values]
    bF = lf(X(tr), y(tr)); bK = lf(X(trk), y(trk)); K = SEG[keep]
    spk = np.array([(g, m, s) not in wms for g, m, s in zip(SP.gid, SP.m, SP.side)]); tp = SP[spk & (SP.split == "train").values].copy()
    tp["key"] = np.where((tp.tier0 == 0) & (tp.m < 14), "0_early", tp.tier0.astype(str))
    return {"all rows (port check)": dict(zip(names, np.round(bF, 4).tolist())),
            "coef": dict(zip(names, np.round(bK, 4).tolist())), "clear_fight_cutoff": cS,
            "size_dist": {k: {str(z): round(float(v), 4) for z, v in d["size"].clip(upper=15).value_counts(normalize=True).sort_index().items()} for k, d in tp.groupby("key")},
            "team-minutes left out": int((~keep).sum()), "team-minutes": len(SEG), "pushes left out of the sizes": int((~spk).sum()),
            "held-out log loss on kept team-minutes (this refit | fit on every minute)": {s: [ll(X(K[K.split == s]), bK, y(K[K.split == s])), ll(X(K[K.split == s]), bF, y(K[K.split == s]))] if (K.split == s).any() else None for s in ("test", "worlds")}}

def app_segment_table():
    js = (config.ROOT / "js" / "sim-tables.js").read_text(encoding="utf-8")
    return json.loads(re.search(r'"segment_push_fight":\{"coef":(\{[^}]*\})', js).group(1))

def write_app(towers):
    """put the towers block inside SIM_TABLES.window (the rest of the window block and the file unchanged)"""
    JS = config.ROOT / "js" / "sim-tables.js"; js = JS.read_text(encoding="utf-8")
    m = re.search(r"(window\.SIM_TABLES\.window = )(\{.*?\});\n", js, flags=re.S)
    W = json.loads(m.group(2)); W["towers"] = towers
    js = js[:m.start(2)] + json.dumps(W, separators=(",", ":")) + js[m.end(2):]
    tmp = JS.with_suffix(".tmp"); tmp.write_text(js, encoding="utf-8"); tmp.replace(JS)

def main():
    with Run("memory_tower_window", params={"app_cut": APP_CUT, "split": config.SPLIT, "chain_s": F.CHAIN, "options": OPT2},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, *[p for c in INP.values() for p in (c["v1"], c["comp"])]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        R = {"source": "research/memory/m31_tower_window.py (29 Nov 2026 AEST)", "options": OPT2}
        for copy in ("research", "app"):
            ns = rates(copy, tag="m31"); info, ev = ns["info"], ns["ev"]
            if copy == "app": ns["ev"] = ev = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
            DEAD, matched = dead_intervals(info, ev, XP, AVG, DT)
            S, Fd, wms, wm = with_towers(F.window_rows, ns, DEAD)
            W, b1, b2, TT = with_towers(F.fit_window, ns, S)
            S0, _, wms0, _ = F.window_rows(ns, DEAD)
            R[copy] = {"deaths matched": matched, "won fights": len(Fd), "window step rows by split": {s: int((S.split == s).sum()) for s in ("train", "test", "worlds")},
                       "steps (train) by next": S[S.split == "train"].y.value_counts().to_dict(), "window team-minutes the same as m21's": wms == wms0,
                       "window": W, "segments": segments(ns, wms)}
        A = R["app"]; js = app_segment_table(); d = {k: round(A["segments"]["all rows (port check)"].get(k, float("nan")) - v, 4) for k, v in js.items()}
        R["port check"] = {"segment_push_fight (differences)": d, "identical": all(abs(v) < 1e-9 for v in d.values())}
        R["app block"] = {"source": f"research/memory/m31_tower_window.py, gol.gg timelines before {APP_CUT}", "options": OPT2,
                          "stage1": A["window"]["stage 1 coef"], "stage2": A["window"]["stage 2 coef"], "take_q": A["window"]["take times s (21 quantiles; option x players alive, n >= 20)"],
                          "segments": {k: A["segments"][k] for k in ("coef", "clear_fight_cutoff", "size_dist")}}
        run.result("port identical", R["port check"]["identical"])
        for s in ("test", "worlds"): run.result(f"research window {s}", R["research"]["window"]["held-out scores"][s]); run.result(f"research segments {s}", R["research"]["segments"]["held-out log loss on kept team-minutes (this refit | fit on every minute)"][s])
        run.save_json(OUT / "m31_tower_window.json", R)
        print(json.dumps({"port check": R["port check"], **{c: {k: R[c][k] for k in ("won fights", "window step rows by split", "steps (train) by next", "window team-minutes the same as m21's")} for c in ("research", "app")},
                          "research window scores": R["research"]["window"]["held-out scores"], "research segments": {k: v for k, v in R["research"]["segments"].items() if k != "size_dist"}}, indent=1, default=str))

if __name__ == "__main__":
    if "--write-app" in sys.argv[1:]:
        Rs = json.load(open(OUT / "m31_tower_window.json", encoding="utf-8"))
        if not Rs["port check"]["identical"]: raise SystemExit("port check failed: js/sim-tables.js not written")
        write_app(Rs["app block"])
    else: main()
