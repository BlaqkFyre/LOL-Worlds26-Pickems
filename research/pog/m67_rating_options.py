"""Rating options on real games, ADCs looked at closely (3 Dec 2026 AEST; Luke: "the rating should be for the game alone then, not a
within role rating, adc is underrepresented so look at the ratings for them closely from real data where approp.").
Options, all from the same box-score weights (the award model's: kills, deaths, assists, kill participation, damage share, CS lead at 15,
vision per minute; js/sim-tables.js SIM_TABLES.pog):
  A  now (v50): the full score WITH the award model's role term (ADC -1.50 ...), percentile among real player-games of every role
  B  the game alone: the score WITHOUT any role term, percentile among real player-games of every role (one pool, no role adjustment)
  C  within role (v46-v49): the score without the role term, percentile among real player-games of the same role
Reference pool: real major-league player-games before the tables' cutoff (as s4_pog.py), so B's pool is new (built here, all roles).
Checks:
  1. real games from 1 Sep, by role and result: mean rating, share under 3 and 7+, ADC deciles
  2. real award games (research/local/pog per-game awards, as s4_pog.py, before the cutoff): how often the award winner is the
     top-rated winner, and each role's share of top-rated winners v its share of real awards
  3. each role's share of the top-rated player of the whole game (all ten), real games from 1 Sep
Output: research/model/pog/m67_rating_options.json.
usage (repo root): python -I research/pog/m67_rating_options.py"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json
import numpy as np, pandas as pd
from lib import config, data
from lib.runlog import Run

ROLES = ["top", "jng", "mid", "bot", "sup"]
CONT = ["kills", "deaths", "assists", "kp", "damageshare", "csd15", "vspm"]
Q = np.linspace(0, 100, 101)
POGD = config.R / "local" / "pog"

def app_pog():
    s = (config.ROOT / "js" / "sim-tables.js").read_text(encoding="utf-8"); i = s.index('"pog":') + 6; d = 0; k = i
    while True:
        c = s[k]; d += c == "{"; d -= c == "}"
        if d == 0 and c == "}": break
        k += 1
    return json.loads(s[i:k + 1])

def prep(X):  # as s4_pog.py
    X = X.copy(); X["kp"] = ((X.kills + X.assists) / X.teamkills.clip(lower=1)).clip(upper=1); X["csd15"] = X.csdiffat15.fillna(0)
    return X.dropna(subset=["kills", "deaths", "assists", "damageshare", "vspm"])

def main():
    with Run("pog_rating_options", params={}, inputs=[config.OE_CSV, config.ROOT / "js" / "sim-tables.js", POGD / "pog_games_matched.csv"]) as run:
        P = app_pog(); w = P["w"]; rt = {r: w.get("r_" + r, 0.0) for r in ROLES}; CUT = P["cutoff"]
        score = lambda X: sum(w[c] * (X[c] - P["mean"][c]) / P["sd"][c] for c in CONT)
        o = data.oe(["gameid", "league", "date", "position", "result", "kills", "deaths", "assists", "teamkills", "damageshare", "csdiffat15", "vspm"])
        o = prep(o[o.league.isin(sorted(config.MAJOR)) & o.position.isin(ROLES) & ~((o.league == "WLDs") & (o.date < "2026-10-01"))])
        o["s"] = score(o); o["u"] = o.s + o.position.map(rt)
        ref = o[o.date < CUT]
        poolB = np.percentile(ref.s, Q)                       # option B: one pool of the score without role term
        def rate(X):
            A = np.array([sum(np.interp(u - rt[r], P["pct"][r], Q) for r in ROLES) / 5 / 10 for u in X.u])
            B = np.interp(X.s, poolB, Q) / 10
            C = np.empty(len(X))
            for r in ROLES:
                m = (X.position == r).values; C[m] = np.interp(X.s.values[m], P["pct"][r], Q) / 10
            return A, B, C
        late = o[o.date >= "2026-09-01"].copy(); late["A"], late["B"], late["C"] = rate(late)
        R = {"source": "research/pog/m67_rating_options.py (3 Dec 2026 AEST)", "table cutoff": CUT, "reference player-games": int(len(ref)), "real games from 1 Sep": int(late.gameid.nunique()),
             "options": {"A": "now (v50): with the award role term, all-role pool", "B": "the game alone: no role term, all-role pool", "C": "within role (v46-v49)"}}
        R["1. mean rating by role and result, A | B | C"] = {f"{r} {nm}": [round(float(late[(late.position == r) & (late.result == res)][k].mean()), 2) for k in "ABC"]
                                                           for r in ROLES for res, nm in ((1, "won"), (0, "lost"))}
        R["1. share under 3 | 7+, A | B | C"] = {f"{r} {nm}": [[round(float((x[k] < 3).mean()), 3), round(float((x[k] >= 7).mean()), 3)] for k in "ABC"]
                                                for r in ROLES for res, nm in ((1, "won"), (0, "lost")) for x in [late[(late.position == r) & (late.result == res)]]}
        D10 = np.linspace(10, 90, 9)
        R["1. ADC deciles (10..90%), won | lost"] = {k: [[round(float(v), 2) for v in np.percentile(late[(late.position == "bot") & (late.result == res)][k], D10)] for res in (1, 0)] for k in "ABC"}
        # 2. award games
        G = prep(pd.read_csv(POGD / "pog_games_matched.csv")); G = G[G.result == 1]
        G = G[(G.groupby("gameid").position.transform("size") == 5) & (G.groupby("gameid").mvp.transform("sum") == 1) & (G.date < CUT)].copy()
        G["s"] = score(G); G["u"] = G.s + G.position.map(rt); G["A"], G["B"], G["C"] = rate(G)
        n = G.gameid.nunique(); real_share = G[G.mvp == 1].position.value_counts(normalize=True)
        R["2. award games (per-game awards before the cutoff)"] = {"games": int(n), "real award share by role": {r: round(float(real_share.get(r, 0)), 3) for r in ROLES}}
        for k in "ABC":
            top = G.loc[G.groupby("gameid")[k].idxmax()]
            R["2. award games (per-game awards before the cutoff)"][k] = {"award winner = top-rated winner": round(float(top.mvp.mean()), 3),
                "top-rated winner's role share": {r: round(float((top.position == r).mean()), 3) for r in ROLES}}
        # 3. top-rated player of the whole game
        R["3. top-rated of all ten, role share (real from 1 Sep)"] = {k: {r: round(float((late.loc[late.groupby("gameid")[k].idxmax()].position == r).mean()), 3) for r in ROLES} for k in "ABC"}
        run.result("award winner = top-rated winner, A | B | C", [R["2. award games (per-game awards before the cutoff)"][k]["award winner = top-rated winner"] for k in "ABC"])
        run.save_json(config.MODEL_DIR / "pog" / "m67_rating_options.json", R)
        print(json.dumps(R, indent=1))

if __name__ == "__main__":
    main()
