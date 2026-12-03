"""Nexus push tables for v59 (3 Dec 2026 AEST; research/memory/nexus-push-plan.md, "v59 build plan"; Luke: "Yes, build v59").
Nothing is refitted: the blocks are copied from fits already saved.
  app block       check: m56_push_app.json "coef" (label A1, trigger B0, every game before the app cut, 10 Nov);
                  kills: m58_push_kills.json "app coef (every push before the app cut)" (attackers' and defenders' kills)
  research block  check: m55_push_check.json A1 "check, trigger B0" coef (train: before config.SPLIT);
                  kills: m58_push_kills.json "research coef (train)"; both from config.MEMORY_OUT, so a cutoff run
                  (RESEARCH_CUTOFF=<date>, research-sim-port-plan.md step 5) reads and writes that cutoff's copies
Both blocks have the app's shape: {cutoff, source, check: {14 terms}, kills: {att: {5 terms}, def: {5 terms}}}.
Writes <MEMORY_OUT>/m60_push_tables.json. --write-app (not in a cutoff run) also writes the app block as SIM_TABLES.nexus_push at the
end of js/sim-tables.js between markers (as m42), then reads it back from the file: every number must equal the JSON (port check).
usage (repo root): python -I research/memory/m60_push_tables.py [--write-app]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import json, re
from lib import config
from lib.runlog import Run

OUT = config.MEMORY_OUT
APP_CUT = "2026-11-10"
JS = config.ROOT / "js" / "sim-tables.js"
START, END = "/* Nexus push tables: BUILT BY research/memory/m60_push_tables.py, never edit by hand */", "/* end Nexus push tables */"
CHECK_N = ["intercept", "1 nexus tower down", "2 nexus towers down", "inhibitors down", "losers alive", "winners alive", "per_10s_until_first_back",
           "per_10s_until_all_back", "per_1k_lead", "per_v1_logit", "baron_buff", "elder_buff", "from 25", "from 35"]
KILL_N = ["intercept", "log push length (s/10 + 1)", "defenders alive at t1", "returners", "attackers alive at t1"]

def pick(d, names, what):
    miss = [k for k in names if k not in d]
    if miss or len(d) != len(names): raise SystemExit(f"{what}: terms do not match ({miss or sorted(d)})")
    return {k: float(d[k]) for k in names}

def main():
    m58p, m55p, m56p = OUT / "m58_push_kills.json", OUT / "m55_push_check.json", config.MODEL_DIR / "memory" / "m56_push_app.json"
    ins = [m58p, m55p] + ([] if config.CUTOFF_RUN else [m56p])
    with Run("memory_push_tables", params={"split": config.SPLIT, "cutoff_run": config.CUTOFF_RUN}, inputs=ins) as run:
        K, C = json.load(open(m58p, encoding="utf-8")), json.load(open(m55p, encoding="utf-8"))
        R = {"source": "research/memory/m60_push_tables.py (3 Dec 2026 AEST)"}
        R["research block (app shape)"] = {"cutoff": config.SPLIT, "source": f"m55_push_check.py (A1, B0) and m58_push_kills.py research coef, gol.gg timelines before {config.SPLIT}",
            "check": pick(C["A1"]["check, trigger B0"]["coef"], CHECK_N, "m55 check"),
            "kills": {"att": pick(K["attackers' kills"]["research coef (train)"], KILL_N, "m58 att"), "def": pick(K["defenders' kills"]["research coef (train)"], KILL_N, "m58 def")}}
        if not config.CUTOFF_RUN:
            P = json.load(open(m56p, encoding="utf-8"))
            if P.get("cutoff") != APP_CUT: raise SystemExit(f"m56 cutoff {P.get('cutoff')} is not {APP_CUT}")
            R["app block"] = {"cutoff": APP_CUT, "source": f"m56_push_app_fit.py (A1, B0) and m58_push_kills.py app coef, gol.gg timelines before {APP_CUT}",
                "check": pick(P["coef"], CHECK_N, "m56 check"),
                "kills": {"att": pick(K["attackers' kills"]["app coef (every push before the app cut)"], KILL_N, "m58 att app"),
                          "def": pick(K["defenders' kills"]["app coef (every push before the app cut)"], KILL_N, "m58 def app")}}
        run.result("research check intercept", R["research block (app shape)"]["check"]["intercept"])
        run.save_json(OUT / "m60_push_tables.json", R)
        print(json.dumps(R, indent=1))
        return R

def write_app(block):
    """SIM_TABLES.nexus_push in js/sim-tables.js between markers (nothing else in the file is touched), then the port check"""
    txt = f"{START}\nwindow.SIM_TABLES.nexus_push = {json.dumps(block, separators=(',', ':'))};\n{END}\n"
    js = JS.read_text(encoding="utf-8"); js = re.sub(re.escape(START) + r".*?" + re.escape(END) + r"\n?", "", js, flags=re.S).rstrip("\n") + "\n" + txt
    tmp = JS.with_suffix(".tmp"); tmp.write_text(js, encoding="utf-8"); tmp.replace(JS)
    m = re.search(re.escape(START) + r"\nwindow\.SIM_TABLES\.nexus_push = (.*?);\n" + re.escape(END), JS.read_text(encoding="utf-8"), flags=re.S)
    back = json.loads(m.group(1)) if m else None
    nums = lambda b: [b["check"][k] for k in CHECK_N] + [b["kills"][s][k] for s in ("att", "def") for k in KILL_N]
    ok = back is not None and back == block and nums(back) == nums(block)
    print(f"port check: {'every number equals the JSON' if ok else 'MISMATCH'} ({len(nums(block))} numbers)")
    if not ok: raise SystemExit(1)

if __name__ == "__main__":
    R = main()
    if "--write-app" in sys.argv[1:]:
        if config.CUTOFF_RUN: raise SystemExit("--write-app is not allowed in a cutoff run")
        write_app(R["app block"])
