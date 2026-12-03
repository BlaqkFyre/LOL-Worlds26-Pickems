"""Follow-up fights for the app (v57; 29 Nov 2026 AEST; plan research/memory/fight-start-plan.md, "v57 build plan"; Luke: "Plan A + F2",
then "Yes, build it" with F2 fitted together with kill credit's alive steps). Three fits, research and app copies:
  1 hazard   F1 option A (m37's form): every 10 s slice from minute 14, at least 20 s after the last kill, with a dead edge; a fight starts
             in the slice; today's count inputs + dead / base terms; ridge by 5-fold CV by game (m37.choose). Research scores are m37's
             (the same fit); here the app copy (games before 10 Nov).
  2 count    (results only, not in the app block: see --write-app) m12's per-minute fight count (count_early, minute terms 0-4; its panel and Poisson fit, copied from m12_fit_timing.py, which
             runs on import) with the fights the hazard covers (their first kill in a hazard slice) taken out of each minute's count.
             Port check: with nothing taken out, the app copy gives SIM_TABLES.timing.count_early (to 4 dp). Held-out (research copy):
             Poisson deviance on the kept counts, this refit v today's count_early form refitted on all fights.
  3 kill side  m9's "who wins each kill" model, steps form (lead, v1, Baron, Elder, players alive at each kill -3..+3; ridge 1; its data
             build copied from m9_fit_credit.py, which runs on import), refitted together with the fight's dead edge at its first kill
             (blue minus red players alive just before the fight's first death, -3..+3 as signed dummies 1 / 2 / 3+). Port check: the
             steps form alone on the app copy gives SIM_TABLES.credit.kill_side (to 4 dp). Held-out (research copy): log loss per kill,
             steps v steps + fight edge, and the mean predicted share of kills going to the side with more alive in fights that start
             with a dead edge, real v each model.
Output: research/model/memory/m39_fight_follow_app.json (app block SIM_TABLES.follow) and a run record. --write-app writes the saved
block into js/sim-tables.js between markers (refused unless both port checks are exact); nothing else in that file is touched.
usage (repo root): python -I research/memory/m39_fight_follow_app.py [--write-app]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, re
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals, dead_at
from common import FIGHT_GAP, wiki_timer
import m37_fight_follow as M37

OUT = config.MEMORY_OUT; JS = config.ROOT / "js" / "sim-tables.js"
START, END = "/* follow-up fight tables: BUILT BY research/memory/m39_fight_follow_app.py, never edit by hand */", "/* end follow-up fight tables */"

# ---------- 1. hazard (m37's form) ----------
def hazard(S):
    E = S[S.edge > 0]; lam, cv = M37.choose(E, M37.Xfull); b = M37.rfit(M37.Xfull(E), E.y.values.astype(float), lam)
    return {"ridge": lam, "slices (edge 1+)": len(E), "fights started": int(E.y.sum()), "coef": dict(zip(M37.BASEN + M37.DBN, np.round(b, 4).tolist()))}

def covered_starts(ns, DEAD):
    """(gid, start second) of every fight whose first kill falls in a hazard slice (as m37 / m36 read slices)"""
    out = set()
    for g, d in ns["ev"][ns["ev"].type == "kill"].groupby("gid"):
        kt = np.sort(d.t.values.astype(float)); dd = DEAD.get(g, {"blue": [], "red": []})
        if not len(kt): continue
        for s in kt[np.r_[True, np.diff(kt) > 20]]:
            t = 10.0 * np.floor(s / 10)
            if t < M37.FROM: continue
            prev = kt[kt < t]
            if len(prev) and t - prev[-1] < M37.GAP: continue
            if dead_at(dd["blue"], t) != dead_at(dd["red"], t): out.add((g, round(float(s), 3)))
    return out

# ---------- 2. count (copied from m12_fit_timing.py: games, fight_starts, panel, dummies, pois_fit, pdev, X1, MW) ----------
M12_INP = {"research": {"cut": config.SPLIT, "wf": config.CUTOFF_RUN, **{k: INP["research"][k] for k in ("v1", "comp")}},
           "app": {"cut": APP_CUT, "wf": True, **{k: INP["app"][k] for k in ("v1", "comp")}}}
SP = {"dragon": 300, "grub": 480, "herald": 900, "baron": 1200}
PH = [0, 14, 20, 25, 30, 35, 999]; PHN = ["0-13", "14-19", "20-24", "25-29", "30-34", "35+"]
NC = ["intercept", *[f"phase {p}" for p in PHN[1:]], "per_1k_abs_lead", "monster_up", "buff_up", "pace_style", "fight_last_minute", "log1p_kills_last_2min"]
N_NEW = NC + [f"minute {i}" for i in range(5)] + ["early 5-9"]
def games(tm, inp):
    v1 = pd.read_csv(inp["v1"]).set_index("gameid"); M = tm[tm.gameid.map(v1.z_v1).notna()].drop_duplicates("gameid").copy()
    cut, wf = inp["cut"], inp["wf"]
    M["split"] = np.where(M.date < cut, "train", "test"); M.loc[M.tournament.str.startswith("Worlds") & ((M.date >= cut) | (not wf)), "split"] = "worlds"
    comp = pd.read_csv(inp["comp"]).set_index("gameid"); M["pace_s"] = M.gameid.map(comp.pace_blue + comp.pace_red).fillna(0)
    return M
def fight_starts(k):
    t = np.sort(k.t.values)
    return t[np.r_[True, np.diff(t) > 20]] if len(t) else t
def panel(M, ev, gold, cov):
    """m12's panel; y = fights starting in the minute, y_kept = those not covered by the hazard"""
    GD = gold[gold.kind == "gold"].assign(sv=lambda d: d.value * np.where(d.side == "blue", 1, -1)).groupby(["gid", "minute"]).sv.sum().to_dict()
    E = {g: d.sort_values("t") for g, d in ev[ev.gid.isin(M.gid)].groupby("gid")}
    PAN = []
    for gi in M.itertuples():
        g = gi.gid; e = E.get(g, ev.iloc[:0]); L = int(gi.len) // 60
        k = e[e.type == "kill"]; fs = fight_starts(k); kt = k.t.values
        fk = np.array([(g, round(float(s), 3)) not in cov for s in fs], bool)
        bar = e[e.type == "baron"]; eld = e[(e.type == "dragon") & (e.detail == "elder")]; drag = e[e.type == "dragon"]; up = []
        nxt = SP["dragon"]; soul = {"blue": 0, "red": 0}; elder_mode = False
        for r in drag.itertuples():
            up.append(("elder" if r.detail == "elder" else "dragon", nxt, r.t))
            if r.detail != "elder": soul[r.side] += 1
            if max(soul.values()) >= 4: elder_mode = True
            nxt = r.t + (360 if elder_mode else 300)
        up.append(("elder" if elder_mode else "dragon", nxt, None))
        nb = SP["baron"]
        for r in bar.itertuples(): up.append(("baron", nb, r.t)); nb = r.t + 360
        up.append(("baron", nb, None))
        for m in range(L + 1):
            t0, t1 = 60 * m, 60 * m + 60
            gd = GD.get((g, m), np.nan)
            mon_up = int(any(s_ <= t0 and (tk is None or tk >= t0) for kk, s_, tk in up if kk in ("dragon", "baron", "elder")))
            buff = int(((bar.t <= t0) & (bar.t > t0 - 180)).any() or ((eld.t <= t0) & (eld.t > t0 - 150)).any())
            f_prev = int(((fs >= t0 - 60) & (fs < t0)).any()) if len(fs) else 0
            k_prev2 = int(((kt >= t0 - 120) & (kt < t0)).sum())
            inm = (fs >= t0) & (fs < t1) if len(fs) else np.array([], bool)
            PAN.append((g, m, gi.split, gd, int(inm.sum()), int((inm & fk).sum()) if len(fs) else 0, mon_up, buff, gi.pace_s, f_prev, k_prev2))
    return pd.DataFrame(PAN, columns=["gid", "m", "split", "gd", "y", "y_kept", "mon_up", "buff", "pace_s", "f_prev", "k_prev2"]).dropna()
def dummies(m): return np.c_[tuple((np.searchsorted(PH, m, side="right") - 1 == i).astype(float) for i in range(1, 6))]
def pois_fit(X, y, l2=1.0, it=60):
    b = np.zeros(X.shape[1]); b[0] = np.log(max(y.mean(), 1e-3))
    for _ in range(it):
        mu = np.exp(X @ b); H = X.T @ (X * mu[:, None]) + l2 * np.eye(len(b)); b += np.linalg.solve(H, X.T @ (y - mu) - l2 * b)
    return b
pdev = lambda mu, y: float(np.mean(mu - y * np.log(np.maximum(mu, 1e-9))))
X1 = lambda d: np.c_[np.ones(len(d)), dummies(d.m.values), (d.gd.abs() / 1000).clip(0, 15), d.mon_up, d.buff, d.pace_s, d.f_prev, np.log1p(d.k_prev2)]
MW = lambda d: np.c_[tuple((d.m.values == i) for i in range(5)) + ((d.m.values >= 5) & (d.m.values < 10),)].astype(float)
XC = lambda d: np.c_[X1(d), MW(d)]

def count(PAN):
    tr = PAN[PAN.split == "train"]; bA = pois_fit(XC(tr), tr.y.values.astype(float)); bK = pois_fit(XC(tr), tr.y_kept.values.astype(float))
    R = {"all fights (port check form)": dict(zip(N_NEW, np.round(bA, 4).tolist())), "kept fights": dict(zip(N_NEW, np.round(bK, 4).tolist())),
         "fights taken out (train)": int(tr.y.sum() - tr.y_kept.sum()), "fights (train)": int(tr.y.sum())}
    for s in ("test", "worlds"):
        d = PAN[PAN.split == s]
        if len(d): R[f"held-out deviance on kept counts, {s} (refit | today's form fit on all fights)"] = [round(pdev(np.exp(XC(d) @ bK), d.y_kept.values), 5), round(pdev(np.exp(XC(d) @ bA), d.y_kept.values), 5)]
    return R

# ---------- 3. kill side (copied from m9_fit_credit.py: level_at, build, logit_fit, split_of; kill_rows / XK extended) ----------
MEM = json.load(open(config.MEMORY_OUT / "memory_tables.json")); ROLES = config.ROLES
def level_at(role, t):
    c = MEM["role_xp"][role]; LX = MEM["level_xp"]
    if t <= 1500: xp = c[0] * t / 600 if t <= 600 else c[0] + (c[1] - c[0]) * (t - 600) / 300 if t <= 900 else c[1] + (c[2] - c[1]) * (t - 900) / 300 if t <= 1200 else c[2] + (c[3] - c[2]) * (t - 1200) / 300
    else: xp = min(LX[17], c[3] + (c[3] - c[2]) / 300 * (t - 1500))
    return max(1, min(18, sum(xp >= x for x in LX)))
def build(tm, ev, rl, gold, z):
    day = dict(zip(tm.gameid, tm.day)); lg = dict(zip(tm.gameid, tm.league))
    G = gold[gold.kind == "gold"].groupby(["gid", "minute", "side"]).value.sum().unstack("side"); gid_of = dict(zip(tm.gameid, tm.gid))
    F = []
    for g, d in ev.sort_values(["gameid", "t"]).groupby("gameid"):
        dth = []; kills = []
        for e in d[d.type == "kill"].itertuples():
            v = rl.get((g, data.key(e.victim_champ)))
            if v is None: raise RuntimeError(f"{g} {e.t}: victim not matched")
            vside = v[1]; vr = ROLES.index(v[0]); dth.append((float(e.t), vside, vr))
            if pd.isna(e.champ): continue
            k = rl.get((g, data.key(e.champ))); a = [rl.get((g, data.key(c))) for c in str(e.assists).split("|")] if isinstance(e.assists, str) and e.assists else []
            if k is None or any(x is None for x in a): raise RuntimeError(f"{g} {e.t}: kill not matched")
            kills.append((float(e.t), e.side, ROLES.index(k[0]), vr, sorted({ROLES.index(x[0]) for x in a} - {ROLES.index(k[0])}), len(dth) - 1))
        resp = [t + wiki_timer(level_at(ROLES[r], t), t) for t, s, r in dth]
        def alive(i_death):
            out = {"blue": 5, "red": 5}
            for j in range(i_death):
                if resp[j] > dth[i_death][0]: out[dth[j][1]] -= 1
            return out
        buff = d[d.type.isin(["baron", "dragon"])]
        cur = []
        for kk in kills + [None]:
            if cur and (kk is None or kk[0] - cur[-1][0] > FIGHT_GAP):
                t0 = cur[0][0]; m = int(t0 // 60); gg = gid_of[g]
                gd = float(G.loc[(gg, m), "blue"] - G.loc[(gg, m), "red"]) if (gg, m) in G.index else np.nan
                bar = buff[(buff.type == "baron") & (buff.t <= t0) & (buff.t > t0 - 180)]; eld = buff[(buff.type == "dragon") & (buff.detail.astype(str) == "elder") & (buff.t <= t0) & (buff.t > t0 - 150)]
                b_ = int((bar.side == "blue").any()) - int((bar.side == "red").any()); e_ = int((eld.side == "blue").any()) - int((eld.side == "red").any())
                rows = [{"t": t, "side": s, "alive": alive(di)} for t, s, k, v, a, di in cur]
                F.append({"g": g, "day": day[g], "league": lg[g], "kills": rows, "gd": gd, "z": z.get(g, np.nan), "baron": b_, "elder": e_})
                cur = []
            if kk is not None: cur.append(kk)
    return F
def split_of(f, cut): return "fit" if f["day"] < cut else ("worlds" if f["league"] == "WLDs" else "after")
def logit_fit(X, y, ridge):
    b = np.zeros(X.shape[1])
    for _ in range(60):
        p = M37.sig(X @ b); H = X.T @ (X * (p * (1 - p))[:, None]) + ridge * np.eye(len(b)); s = np.linalg.solve(H, X.T @ (y - p) - ridge * b); b += s
        if np.abs(s).max() < 1e-8: break
    return b
DIFFS = [-3, -2, -1, 1, 2, 3]
K_STEPS = ["intercept", "per_1k_gold_lead", "per_v1_logit", "baron", "elder"] + [f"alive_diff {x:+d}" for x in DIFFS]
K_EDGE = K_STEPS + [f"fight_edge {x}" for x in (1, 2, 3)]
def kill_rows(fs):
    R = []
    for f in fs:
        if not np.isfinite(f["gd"]) or not np.isfinite(f["z"]): continue
        a0 = f["kills"][0]["alive"]; fe = int(np.clip(a0["blue"] - a0["red"], -3, 3))
        for kr in f["kills"]: R.append((f["gd"] / 1000, f["z"], f["baron"], f["elder"], kr["alive"]["blue"] - kr["alive"]["red"], fe, int(kr["side"] == "blue")))
    return pd.DataFrame(R, columns=["gd", "z", "baron", "elder", "adiff", "fe", "y"])
def XK(d, edge):
    c = [np.ones(len(d)), d.gd, d.z, d.baron, d.elder] + [(d.adiff.clip(-3, 3) == x) for x in DIFFS]
    if edge: c += [(d.fe == v).astype(int) - (d.fe == -v).astype(int) for v in (1, 2, 3)]
    return np.column_stack(c).astype(float)
def kill_side(ALL, cut, report):
    fs = {s: [f for f in ALL if split_of(f, cut) == s] for s in ("fit", "after", "worlds")}; KR = {s: kill_rows(v) for s, v in fs.items()}
    bS = logit_fit(XK(KR["fit"], False), KR["fit"].y.values.astype(float), 1.0); bE = logit_fit(XK(KR["fit"], True), KR["fit"].y.values.astype(float), 1.0)
    R = {"kills (fit)": len(KR["fit"]), "steps": dict(zip(K_STEPS, np.round(bS, 4).tolist())), "steps + fight edge": dict(zip(K_EDGE, np.round(bE, 4).tolist()))}
    if report:
        for s in ("after", "worlds"):
            d = KR[s]
            if not len(d): continue
            pS, pE = M37.sig(XK(d, False) @ bS), M37.sig(XK(d, True) @ bE); y = d.y.values.astype(float)
            ll = lambda p: round(float(-np.mean(y * np.log(np.clip(p, 1e-9, 1)) + (1 - y) * np.log(np.clip(1 - p, 1e-9, 1)))), 5)
            e = (d.fe != 0).values; ah = (d.fe.values[e] > 0)
            R[s] = {"kills": len(d), "log loss per kill (steps | steps + fight edge)": [ll(pS), ll(pE)],
                    "kills in fights starting with a dead edge: share to the side with more alive (real | steps | steps + fight edge)":
                        [round(float(np.mean(y[e] == ah)), 3), round(float(np.mean(np.where(ah, pS[e], 1 - pS[e]))), 3), round(float(np.mean(np.where(ah, pE[e], 1 - pE[e]))), 3)],
                    "kills in fights with a dead edge": int(e.sum())}
    return R

def app_js():
    js = JS.read_text(encoding="utf-8")
    ce = json.loads(re.search(r'window\.SIM_TABLES\.timing = (\{.*?\});\n', js, flags=re.S).group(1))["count_early"]
    ks = json.loads(re.search(r'window\.SIM_TABLES\.credit = (\{.*?\});\n', js, flags=re.S).group(1))["kill_side"]
    return ce, ks
def diffmax(a, b): return max(abs(a[k] - b[k]) for k in b)

def write_app(block):
    txt = f"{START}\nwindow.SIM_TABLES.follow = {json.dumps(block, separators=(',', ':'))};\n{END}\n"
    js = JS.read_text(encoding="utf-8"); js = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", js, flags=re.S).rstrip("\n") + "\n" + txt
    tmp = JS.with_suffix(".tmp"); tmp.write_text(js, encoding="utf-8"); tmp.replace(JS)

def main():
    with Run("memory_fight_follow_app", params={"app_cut": APP_CUT, "split": config.SPLIT, "slice_s": M37.SL, "gap_s": M37.GAP, "from_s": M37.FROM, "kill_ridge": 1.0},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, config.LANE_FEATURES, DTJ, RATES, *[p for c in INP.values() for p in (c["v1"], c["comp"])]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        tm, ev, gold = data.timelines()
        o = data.oe(["gameid", "league", "date", "side", "position", "champion"]); data.check(o); rl = data.roles(o)
        lf = pd.read_csv(config.LANE_FEATURES); z = lf.drop_duplicates("gameid").set_index("gameid").z_v1.to_dict()
        ALL = build(tm, ev, rl, gold, z)
        R = {"source": "research/memory/m39_fight_follow_app.py (29 Nov 2026 AEST)", "fights (kill side, all games)": len(ALL)}
        for copy in config.COPIES:
            ns = rates(copy, tag="m39"); info, ev_ = ns["info"], ns["ev"]
            if copy == "app": ns["ev"] = ev_ = ev_[ev_.gid.map(info.date) < APP_CUT]; ns["info"] = info = info[info.date < APP_CUT]
            DEAD, matched = dead_intervals(info, ev_, XP, AVG, DT); cov = covered_starts(ns, DEAD)
            M = games(tm, M12_INP[copy]); PAN = panel(M, ev, gold, cov)
            R[copy] = {"deaths matched": matched, "fights covered by the hazard (all splits)": len(cov), "count": count(PAN),
                       "kill side": kill_side(ALL, config.SPLIT if copy == "research" else APP_CUT, copy == "research")}
            if copy == "app":
                S = M37.slice_rows(ns, DEAD); R["app"]["hazard"] = hazard(S)
        if not config.CUTOFF_RUN:   # cutoff runs (walk-forward) skip the app copy and every js/ and app_params write
            ce, ks = app_js(); A = R["app"]
            port = {"count_early (largest difference)": round(diffmax(A["count"]["all fights (port check form)"], ce), 6),
                    "kill_side (largest difference)": round(diffmax(A["kill side"]["steps"], ks), 6)}
            port["identical"] = port["count_early (largest difference)"] < 1e-4 and port["kill_side (largest difference)"] < 1e-4
            R["port check"] = port
            R["app block"] = {"cutoff": APP_CUT, "source": f"research/memory/m39_fight_follow_app.py, gol.gg timelines before {APP_CUT}", "slice_s": M37.SL, "gap_s": M37.GAP, "from_s": M37.FROM,
                              "hazard": A["hazard"]["coef"], "ks": A["kill side"]["steps + fight edge"]}   # the count refit is kept in the results only (see --write-app)
            run.result("port check", port)
        for k in R["research"]["count"]:
            if k.startswith("held-out"): run.result(k, R["research"]["count"][k])
        for s in ("after", "worlds"): run.result(f"kill side {s}", R["research"]["kill side"].get(s))
        run.save_json(OUT / "m39_fight_follow_app.json", R)
        print(json.dumps({k: v for k, v in R.items() if k != "app block"}, indent=1, default=str))

if __name__ == "__main__":
    if "--write-app" in sys.argv[1:]:
        Rs = json.load(open(OUT / "m39_fight_follow_app.json", encoding="utf-8"))
        if not Rs["port check"]["identical"]: raise SystemExit("port check failed: js/sim-tables.js not written")
        # 29 Nov, v57 check (m40): the count refit takes the covered fights out of each minute's count, but the engine already drops
        # today's fights that start in a covered slice, so the refit removed them twice (no-edge slices 6.5% v real 7.8%, 45+ min 26.2%).
        # The app keeps today's count (SIM_TABLES.timing.count_early) with the drop; the refit stays in the results for the record.
        write_app({k: v for k, v in Rs["app block"].items() if k != "count_early"})
    else: main()
