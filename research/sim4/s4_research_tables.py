"""Research copy of js/sim-tables.js: every block the app sim reads, fitted on games before 1 Sep (2 Dec 2026 AEST;
research/memory/research-sim-port-plan.md, step 1; Luke: "Port research sim first", route 2: the JS engine becomes the research sim).
Nothing is refitted here: each block is read from where its script saved its before-1-Sep copy.
  top level  P from research/local/sim4/spread/params (the 13 Nov Worlds runs' params; checked byte-identical to ek.zip's ek/params)
             + the lane-level fit those runs used (research/local/sim3/ll_fit2), assembled as s4_tables.py does; cal.default from the
             13 Nov run with the app's option set (ek.zip ek/w_fp_fdt; step 3 refits the gain). v1, players, champions, history and
             POG are left out: held-out games get their inputs from Python (port_ref.py's builder), not from the app's tables.
  memory     the app's block (already fitted before 1 Sep)
  credit     m9's "research block (app shape)"            timing  m12's "research block (app shape)"
  push       m14's "training tables (before 1 Sep)"      open    m42's "research block (app shape)"
  window     m21's research copy at the top level (as the app's top level is m21's), m26's research outside shifts and its
             base push and monster refits without windows and outside chains inside `outside` (as m26's app_layout)
  follow     hazard: m37's F1 "coef A" (the shipped form, fitted before 1 Sep); kill side: m39's research "steps + fight edge";
             slice / gap / from: m39's app block (constants)
  nexus_push the v59 push: m60's "research block (app shape)" (m55's A1 check with trigger B0 and m58's research kill fits, train)
Check: every block against the app's (js/sim-tables.js): same keys at every level, same value types, same list lengths; the
differences are listed in the result file, and expected ones are named.
Output: research/local/sim4/sim-tables-research.js (git-ignored) and research/model/sim4/research_tables_check.json.
--week <date> (2 Dec 2026 AEST; walk-forward option B, research-sim-port-plan.md step 5): the tables for one walk-forward week instead:
  P from that week's fit folder (research/local/sim3/wf_hl/<week>/fit: params3, the refitted fight types fighttypes_s4.json,
  participants, first dragon, lane-level fit; no early-kill pairs, which the app's "counts" option doesn't read); the memory blocks
  from the latest memory cutoff on or before the week (1 Sep: research/model/memory; 29 Sep and 27 Oct: research/local/wf_memory/<cutoff>,
  written by research/local/wf_memory/run_memory.sh); cal option keys as above (the gain is refitted per week by s4_walkforward.js).
  Output: research/local/sim4/wf/<week>/sim-tables.js and tables_check.json (both git-ignored).
usage (repo root): python -I research/sim4/s4_research_tables.py [--week 2026-09-08]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import json, re, zipfile, hashlib
from lib import config
from lib.runlog import Run

L = config.R / "local"; MEM = config.MODEL_DIR / "memory"
SP = L / "sim4" / "spread" / "params"; EKZ = L / "sim4" / "ek.zip"; LLF = L / "sim3" / "ll_fit2" / "lanelevel_fit.json"
CAL_RUN = "ek/w_fp_fdt/test3_results.json"
APP_JS = config.ROOT / "js" / "sim-tables.js"; OUT_JS = L / "sim4" / "sim-tables-research.js"; OUT = config.MODEL_DIR / "sim4" / "research_tables_check.json"
M39_CONST = config.MODEL_DIR / "memory" / "m39_fight_follow_app.json"   # slice / gap / from constants (the same in every copy)
WEEK = sys.argv[sys.argv.index("--week") + 1] if "--week" in sys.argv else None
MEM_CUTS = {"2026-09-01": config.MODEL_DIR / "memory", "2026-09-29": L / "wf_memory" / "2026-09-29", "2026-10-27": L / "wf_memory" / "2026-10-27"}
if WEEK:
    MEM_CUT = max(c for c in MEM_CUTS if c <= WEEK); MEM = MEM_CUTS[MEM_CUT]; WF = L / "sim3" / "wf_hl" / WEEK / "fit"
    SP = WF; LLF = WF / "lanelevel_fit.json"; OUT_JS = L / "sim4" / "wf" / WEEK / "sim-tables.js"; OUT = L / "sim4" / "wf" / WEEK / "tables_check.json"
SRC = {k: MEM / f"{k}.json" for k in ("m9_fit_credit", "m12_fit_timing", "m14_push_timing", "m21_fight_window", "m26_outside_tables",
                                       "m37_fight_follow", "m39_fight_follow_app", "m42_open_base_fit", "m60_push_tables")}
PFILES = ("params3.json", "fighttypes.json", "earlykills.json", "participants.json", "firstdragon.json") if not WEEK else ("params3.json", "fighttypes_s4.json", "participants.json", "firstdragon.json")
BLOCKS = ("memory", "credit", "timing", "push", "window", "follow", "open", "nexus_push")
ld = lambda p: json.load(open(p, encoding="utf-8"))

def app_tables():
    js = APP_JS.read_text(encoding="utf-8"); T = {}
    for line in js.split("\n"):
        m = re.match(r"window\.SIM_TABLES(?:\.(\w+))? = (.*);$", line)
        if m: T[m.group(1) or "_top"] = json.loads(m.group(2))
    return T

def shape_diff(a, b, path=""):
    """differences between the research value a and the app value b: keys, types, list lengths"""
    out = []
    if isinstance(b, dict):
        if not isinstance(a, dict): return [f"{path}: type {type(a).__name__} v app dict"]
        for k in b:
            if k not in a: out.append(f"{path}.{k}: missing in research")
            else: out += shape_diff(a[k], b[k], f"{path}.{k}")
        out += [f"{path}.{k}: only in research" for k in a if k not in b]
    elif isinstance(b, list):
        if not isinstance(a, list): return [f"{path}: type {type(a).__name__} v app list"]
        if len(a) != len(b): out.append(f"{path}: length {len(a)} v app {len(b)}")
        else:
            for i, (x, y) in enumerate(zip(a, b)): out += shape_diff(x, y, f"{path}[{i}]")
    else:
        num = (int, float)
        if not ((isinstance(a, num) and isinstance(b, num)) or type(a) == type(b) or a is None or b is None):
            out.append(f"{path}: type {type(a).__name__} v app {type(b).__name__}")
    return out

def main():
    with Run("sim4_research_tables", params={"cutoff": WEEK or config.SPLIT, "memory_cutoff": MEM_CUT if WEEK else config.SPLIT, "cal_run": CAL_RUN},
             inputs=[APP_JS, LLF, EKZ, *[SP / f for f in PFILES], *SRC.values()]) as run:
        A = app_tables(); S = {k: ld(p) for k, p in SRC.items()}; z = zipfile.ZipFile(EKZ)
        same = {f: hashlib.sha256((SP / f).read_bytes()).hexdigest() == hashlib.sha256(z.read(f"ek/params/{f}")).hexdigest() for f in PFILES} if not WEEK else "week mode: P from the week's fit folder"
        if not WEEK and not all(same.values()): raise SystemExit(f"spread/params differ from ek.zip's ek/params: {same}")
        CR = json.loads(z.read(CAL_RUN))
        # ---------- top level (as s4_tables.py lines 147-150) ----------
        pk = lambda f: ld(SP / f)
        P = pk("params3.json"); P["fight_typed"] = pk("fighttypes_s4.json" if WEEK else "fighttypes.json"); P["lane_level"] = ld(LLF)
        if not WEEK: P["early_kills"] = {k: v for k, v in pk("earlykills.json").items() if k in ("pair", "assist", "cutoff")}
        P["fight_players"] = {k: v for k, v in pk("participants.json").items() if k in ("players", "killer", "victim", "assist", "cutoff")}
        fd = pk("firstdragon.json"); P["taker_first_dragon"] = {"side": fd["taker"], "timing": fd["taker_timing"]}
        top = {"cutoff": WEEK or config.SPLIT, "memory_cutoff": MEM_CUT if WEEK else config.SPLIT, "source": f"research/sim4/s4_research_tables.py: P from {SP.relative_to(config.ROOT).as_posix()} + {LLF.relative_to(config.ROOT).as_posix()}; cal from ek.zip {CAL_RUN}",
               "P": P, "cal": {"default": CR["cal"]}, "cal_scores": {"who_wins": CR["who_wins"], "n_sims_per_game": CR["n_sims_per_game"], "test_league": CR.get("test_league")}}
        # ---------- blocks ----------
        m21r, m26r = S["m21_fight_window"]["research"], S["m26_outside_tables"]["research"]
        TQ = "take times s (21 quantiles; option x players alive, n >= 20)"
        for k in ("stage 1 coef", "stage 2 coef", TQ):   # m26 "fixed" keeps m21's window terms; its research copy must agree
            if m26r["window"][k] != m21r["window"][k]: raise SystemExit(f"m26 research window {k} differs from m21's")
        nw = lambda d: {k: d[k] for k in ("coef", "clear_fight_cutoff")}
        MC = MEM_CUT if WEEK else config.SPLIT   # the memory blocks' cutoff
        R = {"_top": top, "memory": ld(MEM / "memory_tables.json") if WEEK else A["memory"],
             "credit": S["m9_fit_credit"]["research block (app shape)"],
             "timing": S["m12_fit_timing"]["research block (app shape)"],
             "push": {"cutoff": MC, "source": "research/memory/m14_push_timing.py, training tables (before 1 Sep)", **S["m14_push_timing"]["training tables (before 1 Sep)"]},
             "window": {"cutoff": MC, "source": "m21 research copy (top level), m26 research (outside), before 1 Sep", "chain_s": S["m21_fight_window"]["chain_s"],
                        "options": S["m21_fight_window"]["options"], "stage1": m21r["window"]["stage 1 coef"], "stage2": m21r["window"]["stage 2 coef"], "take_q": m21r["window"][TQ],
                        "base_push": nw(m21r["base push, outside windows"]), "monsters": {k: v["coef"] for k, v in m21r["monsters, outside windows"].items()},
                        "outside": {**m26r["outside"], "base_push": nw(m26r["base push, without windows and outside chains"]),
                                    "monsters": {k: v["coef"] for k, v in m26r["monsters, without windows and outside chains"].items()}}},
             "follow": {"cutoff": MC, "source": "hazard m37 F1 coef A, kill side m39 research (before 1 Sep)",
                        **{k: ld(M39_CONST)["app block"][k] for k in ("slice_s", "gap_s", "from_s")},
                        "hazard": S["m37_fight_follow"]["F1"]["coef A"], "ks": S["m39_fight_follow_app"]["research"]["kill side"]["steps + fight edge"]},
             "open": S["m42_open_base_fit"]["research block (app shape)"],
             "nexus_push": S["m60_push_tables"]["research block (app shape)"]}
        # ---------- check against the app's blocks ----------
        D = {"P": shape_diff(P, A["_top"]["P"], "P"), "cal.default": shape_diff(R["_top"]["cal"]["default"], A["_top"]["cal"]["default"], "cal.default")}
        D.update({b: shape_diff(R[b], A[b], b) for b in BLOCKS})
        for b in BLOCKS:   # the source line and cutoff differ by design; the values must too (except memory, which is the app's own)
            D[b] = [d for d in D[b] if not d.startswith((f"{b}.source", f"{b}.cutoff"))]
        changed = {b: R[b] != A[b] for b in BLOCKS}
        chk = {"spread/params = ek.zip ek/params": same, "shape differences (research v app)": D, "block differs in value from the app's": changed,
               "top-level keys left out (inputs come from Python)": [k for k in A["_top"] if k not in ("P", "cal", "cutoff")],
               "cal.default (research | app)": [R["_top"]["cal"]["default"], A["_top"]["cal"]["default"]],
               "13 Nov research scores (the run cal comes from)": top["cal_scores"]}
        js = "/* RESEARCH copy of js/sim-tables.js: every table fitted on games before " + (f"{WEEK} (memory blocks before {MC})" if WEEK else config.SPLIT) + ". BUILT BY research/sim4/s4_research_tables.py; never edit by hand, never load in the app. */\n"
        js += f"window.SIM_TABLES = {json.dumps(R['_top'], separators=(',', ':'))};\n"
        js += "".join(f"window.SIM_TABLES.{b} = {json.dumps(R[b], separators=(',', ':'))};\n" for b in BLOCKS)
        run._pending.append((OUT_JS, js))   # written with the run's other outputs, only if it finishes (lib.runlog queues text the same way)
        run.save_json(OUT, chk)
        run.result("shape differences", {k: len(v) for k, v in D.items()}); run.result("differs in value", changed)
        print(json.dumps({k: v for k, v in chk.items() if k != "13 Nov research scores (the run cal comes from)"}, indent=1)[:12000])

if __name__ == "__main__":
    main()
