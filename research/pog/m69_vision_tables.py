"""Vision by role and result for the sim's box score, v64 (3 Dec 2026 AEST; Luke: "Keep A, fix sim ADCs", then "Yes, build v64").
The sim draws each player's vision a minute from one mean and sd per role (research/sim3/s3_params.py "box": vspm_mean, vspm_sd), the
same for winners and losers. Real winners place more vision (Worlds 2026, ADC 1.58 won v 1.40 lost; research/model/pog/m68_assists.json),
so the sim's winners come out low and so do their ratings (m66).
This fits vision a minute by role and result: mean and sd of the Oracle's Elixir "vspm" over major-league player-games before the app
cut (as the box table; the file's "WLDs" rows before 1 Oct left out). Vision is drawn after the game is decided, so it can't change play.
Writes research/model/pog/m69_vision.json; --write-app also writes SIM_TABLES.vision = {cutoff, source, top: {won: {mean, sd}, lost:
{mean, sd}}, ...} at the end of js/sim-tables.js between markers, then reads it back (port check: every number equals the JSON).
usage (repo root): python -I research/pog/m69_vision_tables.py [--write-app]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json, re
from lib import config, data
from lib.runlog import Run

ROLES = ["top", "jng", "mid", "bot", "sup"]
APP_CUT = "2026-11-10"
JS = config.ROOT / "js" / "sim-tables.js"
START, END = "/* Vision tables: BUILT BY research/pog/m69_vision_tables.py, never edit by hand */", "/* end Vision tables */"

def main():
    with Run("pog_vision_tables", params={"cutoff": APP_CUT}, inputs=[config.OE_CSV]) as run:
        o = data.oe(["gameid", "league", "date", "position", "result", "vspm"])
        o = o[o.league.isin(sorted(config.MAJOR)) & o.position.isin(ROLES) & ~((o.league == "WLDs") & (o.date < "2026-10-01"))].dropna(subset=["vspm"])
        tr = o[o.date < APP_CUT]
        blk = {"cutoff": APP_CUT, "source": f"m69_vision_tables.py: Oracle's Elixir vspm, major leagues before {APP_CUT}, by role and result"}
        n = {}
        for r in ROLES:
            blk[r] = {}
            for res, nm in ((1, "won"), (0, "lost")):
                x = tr[(tr.position == r) & (tr.result == res)].vspm
                blk[r][nm] = {"mean": round(float(x.mean()), 3), "sd": round(float(x.std()), 3)}; n[f"{r} {nm}"] = int(len(x))
        wl = o[(o.league == "WLDs") & (o.date >= "2026-10-01")]
        R = {"source": "research/pog/m69_vision_tables.py (3 Dec 2026 AEST)", "app block": blk, "player-games": n,
             "old table (one mean per role, s3_params box)": {"top": 1.333, "jng": 1.796, "mid": 1.336, "bot": 1.339, "sup": 4.213},
             "Worlds 2026 for comparison (won | lost)": {r: [round(float(wl[(wl.position == r) & (wl.result == res)].vspm.mean()), 3) for res in (1, 0)] for r in ROLES}}
        run.result("bot won | lost mean", [blk["bot"]["won"]["mean"], blk["bot"]["lost"]["mean"]])
        run.save_json(config.MODEL_DIR / "pog" / "m69_vision.json", R)
        print(json.dumps(R, indent=1))
        return R

def write_app(block):
    txt = f"{START}\nwindow.SIM_TABLES.vision = {json.dumps(block, separators=(',', ':'))};\n{END}\n"
    js = JS.read_text(encoding="utf-8"); js = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", js, flags=re.S).rstrip("\n") + "\n" + txt
    tmp = JS.with_suffix(".tmp"); tmp.write_text(js, encoding="utf-8"); tmp.replace(JS)
    m = re.search(re.escape(START) + r"\nwindow\.SIM_TABLES\.vision = (.*?);\n" + re.escape(END), JS.read_text(encoding="utf-8"), flags=re.S)
    back = json.loads(m.group(1)) if m else None
    nums = lambda b: [b[r][k][q] for r in ROLES for k in ("won", "lost") for q in ("mean", "sd")]
    ok = back == block and nums(back) == nums(block)
    print(f"port check: {'every number equals the JSON' if ok else 'MISMATCH'} ({len(nums(block))} numbers)")
    if not ok: raise SystemExit(1)

if __name__ == "__main__":
    R = main()
    if "--write-app" in sys.argv[1:]: write_app(R["app block"])
