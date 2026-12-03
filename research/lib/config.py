"""One place for every data path, date and expected size the research scripts use (14 Nov 2026; Luke: make the research system secure,
accurate, maintainable and scalable). Scripts import from here; nothing else should type a path or a split date.
Paths are relative to the repo root; scripts run from the repo root (python -I research/<folder>/<script>.py)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
R = ROOT / "research"

# data sources (the current copy of each; see STALE for copies that must not be read)
OE_CSV = R / "2026_LoL_esports_match_data_from_OraclesElixir.csv"   # Oracle's Elixir, full file to 15 Nov UTC (replaced 17 Nov AEST: + the Worlds final, + 15 LCP games 10-13 Nov)
TL_MATCH = R / "model" / "sim3" / "tl_match.csv"                     # gol.gg timelines matched to the file (640 games, 12 Nov)
TL_EVENTS = R / "local" / "sim3" / "tl_events.csv"                   # parsed gol.gg timeline events
TL_GOLD = R / "local" / "sim3" / "tl_gold.csv"                       # gold and CS per role per minute
LANE_FEATURES = R / "local" / "sim3" / "out_11nov" / "lanes3_features.csv"  # the current sim's lane inputs (skill gap, champion gold, v1)
FEED_DIR = R / "local" / "feed"                                      # lolesports live stats frames (one JSON per esports game)
FEED_FULL = R / "local" / "feed_full"                                 # the same feed, whole games with team totals (98 Worlds games, pulled 17 Nov)
STALE = {R / "local" / "sim3" / "out" / "tl_match.csv": "older timeline match (626 games); use config.TL_MATCH"}

# where results go
RUNS_DIR = R / "runs"                    # one JSON record per script run + index.csv (committed: small)
CACHE_DIR = R / "local" / "cache"        # reusable intermediate tables (git-ignored), keyed by input fingerprints
MODEL_DIR = R / "model"

# leagues, roles, dates
MAJOR = {"LCK", "LPL", "LEC", "LCS", "LCP", "CBLOL", "FST", "MSI", "EWC", "WLDs"}
ROLES = ["top", "jng", "mid", "bot", "sup"]
WORLDS_FROM = "2026-10-01"     # the file's "WLDs" rows before this are a regional qualifier, not Worlds (CLAUDE.md)
TUNE_FROM, SPLIT = "2026-08-01", "2026-09-01"   # settings are chosen fitting before TUNE_FROM, judging TUNE_FROM..SPLIT; tests from SPLIT
WORLDS_PATCH = "16.20"
# Research cutoff (2 Dec 2026 AEST; walk-forward option B, research/memory/research-sim-port-plan.md): RESEARCH_CUTOFF=<date> moves the
# research split to that date for the memory fits; their results then go to research/local/wf_memory/<date>/ (never research/model),
# and their app copies and js/ writes are skipped. Unset = every script exactly as before.
import os as _os
SPLIT = _os.environ.get("RESEARCH_CUTOFF", SPLIT)
CUTOFF_RUN = "RESEARCH_CUTOFF" in _os.environ
MEMORY_OUT = R / "local" / "wf_memory" / SPLIT if CUTOFF_RUN else MODEL_DIR / "memory"
COPIES = ("research",) if CUTOFF_RUN else ("research", "app")

# sizes the data must have; data.check() stops a script when one is off
EXPECT = {"worlds_games": 98, "major_games": 2888, "timeline_matched": 640, "worlds_timelines": 94}
