"""State-based base model, step 1: the fit (29 Nov 2026 AEST; plan research/memory/base-state-plan.md; Luke: T3s included ("Also t3s"),
10 s slices (D1)). Fits, scores and saves an app block in the result file; no app file is touched (step 2 writes it).
  rows      every real 10 s slice [t, t + 10) of a game, for each side with a base target it can hit at t, outside that side's own
            won-fight windows (m23.window_spans) and after the anchor of each of its outside chains up to the chain's last take
            (m25.outside_chains; the window / outside model plays those). Targets at t: a T3 in a lane whose T2 is down; an inhibitor
            that is up in a lane whose T3 is down; a nexus tower while an inhibitor is down and one stands (respawns 300 / 180 s).
            The Nexus is left to the windows and chains (decision D3: as v51; real outside-chain anchors are never the Nexus, m28).
  outcome   the anchor of an outside chain falling in the slice (its kind), else none. A target that falls in the slice counts as
            hittable (a T2 and the T3 behind it in the same slice).
  model     stage 1, start a base take in this slice (logistic, S1 below, every input from the live state at t);
            stage 2, which target among those hittable (conditional logit: intercept, alive edge, seconds until all enemies back).
            Ridge for each stage by 5-fold CV by game on training games (grid as m25).
  scores    research copy (fit before 1 Sep), held out from 1 Sep and Worlds, log loss per slice over {none, T3, inhib, nxt}:
            full model | today's inputs (stage 1 without players alive, death timers and the new structure-state terms) | base share.
            Pass rule (plan): the full model beats both on both held-out sets.
            No-sim replay on held-out slices: starts per game and the share of starts by enemies alive, fitted (sum of chances) v real.
            Walk-forward (CLAUDE.md): each week from 1 Sep, fit on every earlier game (research copy), games weighted by a half-life
            chosen on the August weeks only (config.TUNE_FROM to SPLIT); summed log loss by week, full | today's inputs | base share.
  app copy  fit on every game before 10 Nov (push_common.APP_CUT), ridge by its own CV; saved as "app block" (not written to js/).
Output: research/model/memory/m29_base_state.json and a run record.
usage (repo root): python -I research/memory/m29_base_state.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run
from push_common import APP_CUT, INP, DTJ, RATES, rates, dead_intervals, dead_at
import m21_fight_window as F
import m23_window_outside as O
import m25_joint_replay as R5

OUT = config.MODEL_DIR / "memory"
SL = 10.0
OPTS = ["T3", "inhib", "nxt"]
GRID = R5.GRID
FOLDS = 5
HALF_LIVES = [None, 30, 60, 120, 240]   # days; chosen on the August weeks only
INHIB_BACK, NXT_BACK = 300, 180
BASEK = {"T3", "inhib", "nxt"}
S1N = ["intercept", "own_alive", "enemy_alive", "per_10s_until_first_back", "per_10s_until_all_back", "per_1k_lead", "per_v1_logit",
       "baron_buff", "elder_buff", "from 25", "from 35", "siege_style_sum", "net_kills_last_60s",
       "open_lanes", "lanes_ready_for_T3", "enemy_inhibs_down", "lane_just_opened", "base_take_last_60s", "own_base_under_attack",
       "up_T3", "up_inhib", "up_nxt"]
TODAY = [n for n in S1N if n not in ("own_alive", "enemy_alive", "per_10s_until_first_back", "per_10s_until_all_back",
                                    "lanes_ready_for_T3", "own_base_under_attack", "up_T3", "up_inhib", "up_nxt")]
S2N = ["intercept", "per_alive_diff", "per_10s_until_all_back"]
sig = lambda x: 1 / (1 + np.exp(-x))

def slice_rows(ns, DEAD):
    ev, info, GD = ns["ev"], ns["info"], ns["GD"]
    anchors = {}
    for c in R5.outside_chains(ns):
        anchors.setdefault((c["gid"], c["w"]), []).append((c["anchor"][0], c["anchor"][2], max([c["anchor"][0]] + list(c["took_t"]))))
    rows, checks = [], {"anchors": 0, "anchors in rows": 0, "anchor target not hittable at the slice start (set hittable)": 0}
    for g, d in ev.sort_values(["gid", "t"]).groupby("gid"):
        if g not in info.index: continue
        gi = info.loc[g]; glen = float(gi.len)
        objs = F.game_objects(d); Fl = F.fights_of(d); sp = O.window_spans(objs, Fl); dd = DEAD.get(g, {"blue": [], "red": []})
        towers = [(t, sd, str(de)) for t, sd, ty, de in zip(d.t, d.side, d.type, d.detail) if ty == "tower"]
        kills = [(float(t), sd) for t, sd, ty in zip(d.t, d.side, d.type) if ty == "kill"]
        for w in ("blue", "red"):
            o = "red" if w == "blue" else "blue"; sg = 1 if w == "blue" else -1
            mine = [x for x in objs if x[1] == w]; theirs = [x for x in objs if x[1] == o]
            t2 = [(t, F.lane_of(de)) for t, sd, de in towers if sd == w and de.startswith("T2")]
            bar_t = [x[0] for x in mine if x[2] == "baron"]; eld_t = [x[0] for x in mine if x[2] == "elder"]
            an = sorted(anchors.get((g, w), [])); checks["anchors"] += len(an)
            chains = [(a0, a1) for a0, _, a1 in an]
            t = 0.0
            while t < glen:
                t1 = t + SL
                if any(s0 < t1 and s1 >= t for s0, s1 in sp[w]) or any(a0 < t <= a1 for a0, a1 in chains): t = t1; continue
                hit = [x for x in an if t <= x[0] < t1]; y = hit[0][1] if hit else "none"
                T3d = {x[3] for x in mine if x[2] == "T3" and x[0] < t}; T2d = {L for tt, L in t2 if tt < t}
                inhd = {x[3] for x in mine if x[2] == "inhib" and t - INHIB_BACK < x[0] < t}
                nxd = min(2, sum(1 for x in mine if x[2] == "nxt" and t - NXT_BACK < x[0] < t))
                up = {"T3": any(L in T2d and L not in T3d for L in F.LANES), "inhib": any(L in T3d and L not in inhd for L in F.LANES), "nxt": bool(inhd) and nxd < 2}
                if y != "none" and not up[y]: up[y] = True; checks["anchor target not hittable at the slice start (set hittable)"] += 1
                if not any(up.values()): t = t1; continue
                if y != "none": checks["anchors in rows"] += 1
                back = sorted(e - t for s_, e in dd[o] if s_ <= t < e)
                gd = next((GD[(g, mm)] for mm in (int(t // 60), int(t // 60) - 1) if (g, mm) in GD and GD[(g, mm)] == GD[(g, mm)]), 0.0)
                rows.append({"gid": g, "split": gi.split, "date": gi.date, "t": t, "y": y,
                             "own_alive": 5 - min(5, dead_at(dd[w], t)), "enemy_alive": 5 - min(5, dead_at(dd[o], t)),
                             "first_back": back[0] if back else 0.0, "all_back": back[-1] if back else 0.0,
                             "lead": F.cl(gd * sg / 1000, -15, 15), "z": float(gi.z) * sg,
                             "baron_buff": int(any(t - 180 < x <= t for x in bar_t)), "elder_buff": int(any(t - 150 < x <= t for x in eld_t)),
                             "siege_s": float(gi.siege_s), "net_k": F.cl(sum(1 if sd == w else -1 for tk, sd in kills if t - 60 <= tk < t), -5, 5),
                             "open": len(T3d), "ready": sum(1 for L in F.LANES if L in T2d and L not in T3d), "inh_down": len(inhd),
                             "just_opened": int(any(x[2] == "T3" and t - 60 <= x[0] < t for x in mine)),
                             "base_last": int(any(x[2] in BASEK and t - 60 <= x[0] < t for x in mine)),
                             "under_attack": int(any(x[2] in BASEK and t - 60 <= x[0] < t for x in theirs)),
                             **{f"up_{k}": int(up[k]) for k in OPTS}})
                t = t1
    return pd.DataFrame(rows), checks

def X1(d, cols=S1N):
    full = {"intercept": np.ones(len(d)), "own_alive": d.own_alive, "enemy_alive": d.enemy_alive, "per_10s_until_first_back": d.first_back / 10,
            "per_10s_until_all_back": d.all_back / 10, "per_1k_lead": d.lead, "per_v1_logit": d.z, "baron_buff": d.baron_buff, "elder_buff": d.elder_buff,
            "from 25": d.t >= 1500, "from 35": d.t >= 2100, "siege_style_sum": d.siege_s, "net_kills_last_60s": d.net_k,
            "open_lanes": d.open, "lanes_ready_for_T3": d.ready, "enemy_inhibs_down": d.inh_down, "lane_just_opened": d.just_opened,
            "base_take_last_60s": d.base_last, "own_base_under_attack": d.under_attack, "up_T3": d.up_T3, "up_inhib": d.up_inhib, "up_nxt": d.up_nxt}
    return np.c_[tuple(np.asarray(full[c], float) for c in cols)]
def X2(d):
    base = np.c_[np.ones(len(d)), d.own_alive - d.enemy_alive, d.all_back / 10].astype(float); K, P = len(OPTS), len(S2N)
    X = np.zeros((len(d), K, K * P))
    for k in range(K): X[:, k, k * P:(k + 1) * P] = base
    return X, np.c_[tuple(d[f"up_{k}"].values for k in OPTS)].astype(bool)
yb = lambda d: (d.y != "none").values.astype(float)
yi = lambda d: np.array([OPTS.index(v) for v in d.y])

def wlogit(X, y, l2, w=None, it=60):
    """ridge logistic (intercept not penalised), optional row weights"""
    w = np.ones(len(y)) if w is None else w; b = np.zeros(X.shape[1]); P = l2 * np.eye(X.shape[1]); P[0, 0] = 0
    for _ in range(it):
        p = sig(X @ b); H = X.T @ (X * (w * p * (1 - p))[:, None]) + P + 1e-9 * np.eye(len(b)); g = X.T @ (w * (y - p)) - P @ b
        st = np.linalg.solve(H, g); b += st
        if np.abs(st).max() < 1e-8: break
    return b
def wclogit(X, M, yv, l2, w=None, it=60):
    """conditional logit with ridge on every term (intercepts identified by the ridge), optional row weights"""
    w = np.ones(len(yv)) if w is None else w; b = np.zeros(X.shape[2])
    for _ in range(it):
        u = np.where(M, X @ b, -np.inf); u -= u.max(1, keepdims=True); p = np.exp(u); p /= p.sum(1, keepdims=True)
        xb = np.einsum("rk,rkp->rp", p, X); xc = X[np.arange(len(yv)), yv]
        g = (w[:, None] * (xc - xb)).sum(0) - l2 * b
        H = np.einsum("r,rk,rkp,rkq->pq", w, p, X, X) - np.einsum("r,rp,rq->pq", w, xb, xb) + l2 * np.eye(len(b))
        st = np.linalg.solve(H, g); b += st
        if np.abs(st).max() < 1e-8: break
    return b
def p_all(d, b1, b2, cols=S1N):
    """chance of each outcome per slice: [none, T3, inhib, nxt]"""
    s = sig(X1(d, cols) @ b1); X, M = X2(d); p2 = F.clogit_p(X, M, b2)
    return np.c_[1 - s, s[:, None] * p2]
def ll_all(d, P):
    k = np.array([0 if v == "none" else 1 + OPTS.index(v) for v in d.y]); return float(-np.mean(np.log(np.clip(P[np.arange(len(d)), k], 1e-12, 1))))

def fit(d, l1, l2, cols=S1N, w=None):
    b1 = wlogit(X1(d, cols), yb(d), l1, w); T = d[d.y != "none"]; wt = None if w is None else w[(d.y != "none").values]
    X, M = X2(T); return b1, wclogit(X, M, yi(T), l2, wt)
def base_fit(d, w=None):
    """base share: stage 1 intercept only, stage 2 equal among those hittable"""
    return np.array([np.average(yb(d), weights=w)]), np.zeros(len(OPTS) * len(S2N))
def p_base(d, b1):
    s = np.full(len(d), b1[0]); X, M = X2(d); p2 = F.clogit_p(X, M, np.zeros(X.shape[2])); return np.c_[1 - s, s[:, None] * p2]

def choose(tr, cols):
    gids = np.array(sorted(tr.gid.unique())); rng = np.random.default_rng(29); fold = dict(zip(gids, rng.permutation(len(gids)) % FOLDS)); f = tr.gid.map(fold).values
    cv1, cv2 = {}, {}
    for lam in GRID:
        a1 = a2 = n1 = n2 = 0.0
        for k in range(FOLDS):
            trk, ho = tr[f != k], tr[f == k]; b1 = wlogit(X1(trk, cols), yb(trk), lam)
            p = np.clip(sig(X1(ho, cols) @ b1), 1e-12, 1 - 1e-12); y = yb(ho); a1 += float(-np.sum(y * np.log(p) + (1 - y) * np.log(1 - p))); n1 += len(ho)
            Tk, Th = trk[trk.y != "none"], ho[ho.y != "none"]
            if len(Th):
                X, M = X2(Tk); b2 = wclogit(X, M, yi(Tk), lam); Xh, Mh = X2(Th); a2 += F.clogit_ll(Xh, Mh, yi(Th), b2) * len(Th); n2 += len(Th)
        cv1[lam] = round(a1 / n1, 6); cv2[lam] = round(a2 / max(n2, 1), 6)
    return min(cv1, key=cv1.get), min(cv2, key=cv2.get), cv1, cv2

def by_alive(d, P):
    """starts by enemies alive at the slice: real count | fitted (sum of chances)"""
    s = 1 - P[:, 0]; return {f"{a} enemies alive": [int(((d.enemy_alive == a) & (d.y != "none")).sum()), round(float(s[(d.enemy_alive == a).values].sum()), 1)] for a in range(6)}

def research(S):
    tr = S[S.split == "train"]; R = {}
    l1, l2, cv1, cv2 = choose(tr, S1N); b1, b2 = fit(tr, l1, l2)
    t1, t2_, _, _ = choose(tr, TODAY); c1, c2 = fit(tr, t1, t2_, TODAY); z1, _ = base_fit(tr)
    R["ridge (stage 1, stage 2)"] = {"full": [l1, l2], "today's inputs": [t1, t2_]}; R["CV log loss by ridge (full)"] = {"stage 1": cv1, "stage 2": cv2}
    R["coef (full)"] = {"stage 1": dict(zip(S1N, np.round(b1, 4).tolist())), "stage 2": {k: dict(zip(S2N, np.round(b2[i * 3:(i + 1) * 3], 4).tolist())) for i, k in enumerate(OPTS)}}
    R["coef (today's inputs, stage 1)"] = dict(zip(TODAY, np.round(c1, 4).tolist()))
    for s in ("train", "test", "worlds"):
        q = S[S.split == s]
        if not len(q): R[s] = None; continue
        Pf, Pt, Pb = p_all(q, b1, b2), p_all(q, c1, c2, TODAY), p_base(q, z1); ng = q.gid.nunique()
        R[s] = {"slices": len(q), "games": ng, "starts": int((q.y != "none").sum()), "starts by kind": q[q.y != "none"].y.value_counts().to_dict(),
                "log loss per slice (full | today's inputs | base share)": [round(ll_all(q, Pf), 5), round(ll_all(q, Pt), 5), round(ll_all(q, Pb), 5)],
                "starts per game (real | full | today's inputs)": [round(int((q.y != "none").sum()) / ng, 3), round(float((1 - Pf[:, 0]).sum()) / ng, 3), round(float((1 - Pt[:, 0]).sum()) / ng, 3)],
                "starts by kind per game (real | full)": {k: [round(int((q.y == k).sum()) / ng, 3), round(float(Pf[:, 1 + i].sum()) / ng, 3)] for i, k in enumerate(OPTS)},
                "starts by enemies alive (real | full)": by_alive(q, Pf), "starts by enemies alive (real | today's inputs)": by_alive(q, Pt)}
        if s != "train":
            L = R[s]["log loss per slice (full | today's inputs | base share)"]; R[s]["pass (full beats both)"] = L[0] < L[1] and L[0] < L[2]
    R["pass rule met (both held-out sets)"] = all(R[s] and R[s]["pass (full beats both)"] for s in ("test", "worlds"))
    return R, (l1, l2), (t1, t2_)

def walk_forward(S, lam, lamT):
    dt = pd.to_datetime(S.date); S = S.assign(_d=dt); wk0 = pd.Timestamp(config.TUNE_FROM); split = pd.Timestamp(config.SPLIT)
    weeks = []; t = wk0
    while t <= dt.max(): weeks.append(t); t += pd.Timedelta(days=7)
    def run(hl, wks):
        out = []
        for a in wks:
            tr, te = S[S._d < a], S[(S._d >= a) & (S._d < a + pd.Timedelta(days=7))]
            if not len(te) or not (tr.y != "none").sum(): continue
            w = None if hl is None else 0.5 ** ((a - tr._d).dt.days.values / hl)
            b1, b2 = fit(tr, *lam, w=w); c1, c2 = fit(tr, *lamT, cols=TODAY, w=w); z1, _ = base_fit(tr, w)
            out.append({"week": str(a.date()), "slices": len(te), "worlds slices": int((te.split == "worlds").sum()),
                        "ll": [ll_all(te, p_all(te, b1, b2)) * len(te), ll_all(te, p_all(te, c1, c2, TODAY)) * len(te), ll_all(te, p_base(te, z1)) * len(te)],
                        "ll worlds": [ll_all(q, p_all(q, b1, b2)) * len(q), ll_all(q, p_all(q, c1, c2, TODAY)) * len(q), ll_all(q, p_base(q, z1)) * len(q)] if len(q := te[te.split == "worlds"]) else [0, 0, 0]})
        return out
    tune = {str(hl): round(sum(r["ll"][0] for r in run(hl, [w for w in weeks if w < split])), 3) for hl in HALF_LIVES}
    hl = HALF_LIVES[[str(h) for h in HALF_LIVES].index(min(tune, key=tune.get))]
    res = run(hl, [w for w in weeks if w >= split]); n = sum(r["slices"] for r in res); nw = sum(r["worlds slices"] for r in res)
    return {"half-life chosen on August weeks (days; None = unweighted)": hl, "August summed log loss by half-life (full)": tune,
            "weeks from 1 Sep": len(res), "slices": n, "worlds slices": nw,
            "mean log loss per slice, all from 1 Sep (full | today's inputs | base share)": [round(sum(r["ll"][i] for r in res) / n, 5) for i in range(3)],
            "mean log loss per slice, Worlds slices (full | today's inputs | base share)": [round(sum(r["ll worlds"][i] for r in res) / nw, 5) for i in range(3)] if nw else None,
            "by week": [{"week": r["week"], "slices": r["slices"], "log loss (full | today's | base)": [round(v / r["slices"], 5) for v in r["ll"]]} for r in res]}

def main():
    with Run("memory_base_state", params={"slice_s": SL, "split": config.SPLIT, "tune_from": config.TUNE_FROM, "app_cut": APP_CUT, "chain_s": F.CHAIN, "ridge_grid": GRID, "half_lives": [str(h) for h in HALF_LIVES]},
             inputs=[config.TL_MATCH, config.TL_EVENTS, config.TL_GOLD, config.OE_CSV, DTJ, RATES, *[p for c in INP.values() for p in (c["v1"], c["comp"])]]) as run:
        o_ = data.oe(["gameid", "league", "date", "playername", "xpat10", "xpat15", "xpat20", "xpat25"]).dropna()
        XP = {(g, str(p).lower()): (a, b, c, d) for g, p, a, b, c, d in zip(o_.gameid, o_.playername, o_.xpat10, o_.xpat15, o_.xpat20, o_.xpat25)}
        DT = json.load(open(DTJ)); AVG = tuple(np.mean([DT["role_xp"][r] for r in config.ROLES], axis=0))
        Rs = {"source": "research/memory/m29_base_state.py (29 Nov 2026 AEST)", "stage 1 inputs": S1N, "today's inputs (stage 1)": TODAY, "stage 2 inputs": S2N, "options": OPTS}
        ns = rates("research", tag="m29"); DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT)
        S, ck = slice_rows(ns, DEAD); Rs["research"] = {"deaths matched": matched, "row checks": ck, "slices by split": S.split.value_counts().to_dict()}
        R, lam, lamT = research(S); Rs["research"].update(R)
        Rs["walk-forward"] = walk_forward(S, lam, lamT)
        ns = rates("app", tag="m29"); info, ev = ns["info"], ns["ev"]
        ns["ev"] = ev[ev.gid.map(info.date) < APP_CUT]; ns["info"] = info[info.date < APP_CUT]
        DEAD, matched = dead_intervals(ns["info"], ns["ev"], XP, AVG, DT); A, cka = slice_rows(ns, DEAD); A = A.assign(split="train")
        l1, l2, cv1, cv2 = choose(A, S1N); b1, b2 = fit(A, l1, l2)
        Rs["app"] = {"deaths matched": matched, "row checks": cka, "slices": len(A), "games": int(A.gid.nunique()), "starts": int((A.y != "none").sum()), "ridge (stage 1, stage 2)": [l1, l2]}
        Rs["app block"] = {"cutoff": APP_CUT, "source": f"research/memory/m29_base_state.py, gol.gg timelines before {APP_CUT}", "slice_s": SL, "options": OPTS,
                           "stage1": dict(zip(S1N, np.round(b1, 4).tolist())), "stage2": {k: dict(zip(S2N, np.round(b2[i * 3:(i + 1) * 3], 4).tolist())) for i, k in enumerate(OPTS)}}
        run.result("pass rule met", Rs["research"]["pass rule met (both held-out sets)"])
        for s in ("test", "worlds"):
            if Rs["research"].get(s): run.result(f"{s} log loss (full | today | base)", Rs["research"][s]["log loss per slice (full | today's inputs | base share)"])
        run.result("walk-forward (full | today | base)", Rs["walk-forward"]["mean log loss per slice, all from 1 Sep (full | today's inputs | base share)"])
        run.save_json(OUT / "m29_base_state.json", Rs)
        print(json.dumps({k: Rs["research"].get(k) for k in ("row checks", "slices by split", "ridge (stage 1, stage 2)", "test", "worlds", "pass rule met (both held-out sets)")}, indent=1, default=str))
        print(json.dumps({k: v for k, v in Rs["walk-forward"].items() if k != "by week"}, indent=1, default=str))

if __name__ == "__main__":
    main()
