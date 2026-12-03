/* Game-state simulator (sim session 4, 13 Nov 2026): a port of research/sim3/s3_sim.py to the browser.
   Every event is a random draw from chances fitted to real games (the tables in js/sim-tables.js); nothing is scripted to a result.
   The same inputs and seed replay the same game. JS and Python random generators differ, so single games don't match the research
   sim one for one; averages over many games must (checked by research/sim4/port_check.html).
   Ported: the default sim (lane x tier pushes, tower-push phase fix), draft styles as timing ("timing") or side ("side"),
   fight types ("typed"), won-fight pushes ("on" / "simple"), lane-level play (fit version 2 or 3).
   Not ported (opt-in research variants that were not kept): "within", game form, "endings", kill_z_phase, fight_eps_phase. */
(function(){
"use strict";
const ROLES = ["top", "jng", "mid", "bot", "sup"];
const LANES = ["TOP", "MID", "BOT"], LANE_ROLES = {TOP: [0], MID: [2], BOT: [3, 4]};
const PH = [0, 14, 20, 25, 30, 35], PHN = ["0-13", "14-19", "20-24", "25-29", "30-34", "35+"];
const phOf = m => { let n = 0; for(const p of PH) if(m >= p) n++; return PHN[n - 1]; };
const FPH = m => m < 14 ? "0-13" : m < 25 ? "14-24" : m < 35 ? "25-34" : "35+";
const SPAWN = {dragon: 300, grub: 480, herald: 900, baron: 1200};
const BARON_BUFF = 180, ELDER_BUFF = 150, INHIB_BACK = 300;
/* game memory (18 Nov 2026; research/memory/game-memory-report.md). Official rules, League wiki (read 14 and 18 Nov 2026):
   Respawn page: base wait by level 1-18 and a time factor from 15:00 (+0.425% each 30 s to 30:00, +0.30% to 45:00, +1.45% to 55:00, cap +50%);
   Turret page: "Nexus turrets respawn 3 minutes after being destroyed"; Inhibitor page: "Destroyed inhibitors respawn after 5 minutes".
   The data parts (each role's XP by minute, the real gaps from the last kill to the Nexus, between structures and between kills) are in
   SIM_TABLES.memory, built by research/memory/build_memory_tables.py. Off with cal.game_memory = "off" (the v50 behaviour). */
const NEXUS_TURRET_BACK = 180;
const BASE_WAIT = [10, 10, 12, 12, 14, 16, 20, 25, 28, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50, 52.5];
const timeFactor = t => { const h = t / 30; return Math.min(0.5, 0.00425 * clamp(h - 30, 0, 30) + 0.003 * clamp(h - 60, 0, 30) + 0.0145 * clamp(h - 90, 0, 20)); };
const quant = (q, u) => { const x = u * (q.length - 1), i = Math.floor(x); return i >= q.length - 1 ? q[q.length - 1] : q[i] + (q[i + 1] - q[i]) * (x - i); };
/* structure rules v1 (28 Nov): the share of a quantile table below x (the inverse of quant; the first point at or above x) */
const qcdf = (q, x) => { const n = q.length; if(x <= q[0]) return 0; if(x > q[n - 1]) return 1;
  let i = 1; while(q[i] < x) i++; return (i - 1 + (x - q[i - 1]) / (q[i] - q[i - 1])) / (n - 1); };
const sig = x => 1 / (1 + Math.exp(-x));
const DEFAULT_CAL = {gain: 1, lane_mu: 1, lane_k: 1, fight_eps: 0, max_min: 70, style_mode: "side"};
const g0 = (o, k, d) => (o && o[k] != null) ? o[k] : d;   // Python dict.get
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---- seeded random generator (sfc32, seeded through splitmix32 from a number) ---- */
function RNG(seed){
  let s = (Math.floor(Math.abs(seed)) % 4294967296) >>> 0, hi = Math.floor(Math.abs(seed) / 4294967296) >>> 0;
  const sm = () => { s = (s + 0x9e3779b9) >>> 0; let z = s ^ hi; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); return (z ^ (z >>> 16)) >>> 0; };
  let a = sm(), b = sm(), c = sm(), d = sm(), spare = null;
  const u32 = () => { a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0; return t >>> 0; };
  for(let i = 0; i < 12; i++) u32();
  const R = {};
  R.random = () => (u32() + u32() / 4294967296) / 4294967296;     // [0, 1)
  R.uniform = (lo, hi_) => lo + (hi_ - lo) * R.random();
  R.normal = (mu, sd) => { let z; if(spare != null){ z = spare; spare = null; } else { let u = 0, v = 0; while(!u) u = R.random(); v = R.random();
    const r = Math.sqrt(-2 * Math.log(u)); z = r * Math.cos(2 * Math.PI * v); spare = r * Math.sin(2 * Math.PI * v); } return (mu || 0) + (sd == null ? 1 : sd) * z; };
  R.poisson = mu => { if(!(mu > 0)) return 0; if(mu > 60) return Math.max(0, Math.round(R.normal(mu, Math.sqrt(mu))));
    const L = Math.exp(-mu); let k = 0, p = 1; do { k++; p *= R.random(); } while(p > L); return k - 1; };
  R.gamma = shape => { if(shape < 1){ const u = R.random(); return R.gamma(1 + shape) * Math.pow(u || 1e-300, 1 / shape); }
    const d_ = shape - 1 / 3, c_ = 1 / Math.sqrt(9 * d_);
    for(;;){ let x, v; do { x = R.normal(); v = 1 + c_ * x; } while(v <= 0); v = v * v * v; const u = R.random();
      if(u < 1 - 0.0331 * x * x * x * x || Math.log(u) < 0.5 * x * x + d_ * (1 - v + Math.log(v))) return d_ * v; } };
  R.negbin = (n, p) => R.poisson(R.gamma(n) * (1 - p) / p);       // numpy negative_binomial(n, p): failures before n successes
  R.pick = (vals, probs) => { let u = R.random(), acc = 0; for(let i = 0; i < vals.length; i++){ acc += probs[i]; if(u < acc) return vals[i]; } return vals[vals.length - 1]; };
  R.pickUniform = vals => vals[Math.min(vals.length - 1, Math.floor(R.random() * vals.length))];
  return R;
}

function cholesky(M){ const n = M.length, L = M.map(() => new Array(n).fill(0));
  for(let i = 0; i < n; i++) for(let j = 0; j <= i; j++){ let s = M[i][j]; for(let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j]; } return L; }
const plusEye = M => M.map((r, i) => r.map((v, j) => v + (i === j ? 1 : 0)));
const matVec = (L, v) => L.map(r => r.reduce((s, x, j) => s + x * v[j], 0));
const norm = a => { const s = a.reduce((x, y) => x + y, 0); return a.map(x => x / s); };
const table = t => { const ks = Object.keys(t); return [ks.map(Number), norm(ks.map(k => t[k]))]; };

class Sim {
  constructor(P, cal){
    this.P = P; this.cal = Object.assign({}, DEFAULT_CAL, cal || {});
    this.L15 = cholesky(plusEye(P.lane_cov15));
    const d10 = P.lane_cov10.map((r, i) => r[i]), d15 = P.lane_cov15.map((r, i) => r[i]);
    const mr = d10.reduce((s, v, i) => s + Math.sqrt(v / d15[i]), 0) / d10.length;
    this.A = Math.log(mr) / Math.log(10 / 15);
    this.ph = {}; this.segPh = {}; PHN.forEach(p => { this.ph[p] = g0(P.fights, "phase " + p, 0); this.segPh[p] = g0(P.segments, "phase " + p, 0); });
    this.fsize = {}; for(const ph in P.fight_size_table) this.fsize[ph] = table(P.fight_size_table[ph]);
    const ks = P.role_kill_share, ds = P.role_death_share, ap = P.role_assist_per_team_kill;
    this.kw = norm(ROLES.map(r => ks[r])); this.dw = norm(ROLES.map(r => ds[r]));
    this.ap = ROLES.map(r => Math.min(0.95, ap[r] / Math.max(1e-6, 1 - ks[r])));
    this.gs = norm(ROLES.map(r => P.box[r].gold_share));
    const sw = P.gold_swing_share || {};
    this.swLane = norm(ROLES.map((r, i) => g0(sw.laning, r, this.gs[i]))); this.swLate = norm(ROLES.map((r, i) => g0(sw.after, r, this.gs[i])));
    this.spush = {};
    if(P.segment_push){ for(const k in P.segment_push.size_dist) this.spush[k] = table(P.segment_push.size_dist[k]);
      ["0_early", "0", "1", "2"].forEach(k => { if(!this.spush[k]) this.spush[k] = this.spush["0"] || [[1], [1]]; }); }
    this.push = {}; const bp = P.base_push.size_dist_by_state || {no_inhib_down: P.base_push.size_dist, inhib_down: P.base_push.size_dist};
    for(const st in bp) this.push[st] = table(bp[st]);
    this.LL = null;
    if(P.lane_level){ const ll = P.lane_level, kr = ll.kill_role, lk = ll.event_gold ? "lean_per_1k_expected_lead" : "lean_per_1k_own_lead";
      this.LL = {chol: cholesky(plusEye(ll.cov15)), z: ROLES.map(r => ll.coef[r].z), ak: kr.killer.role_intercepts, bk: kr.killer[lk],
        av: kr.victim.role_intercepts, bv: kr.victim[lk], ev: null};
      if(ll.event_gold){ const eg = ll.event_gold, pk = eg.top.own_lane_plate != null ? ["own_lane_plate", "other_lane_plate"] : ["team_plate"];
        this.LL.ev = {}; ["own_kill", "own_death", "own_assist", ...pk].forEach(k => { this.LL.ev[k] = ROLES.map(r => eg[r][k]); });
        this.LL.zPre = ROLES.map(r => ll.coef_pregame[r].z); } }
    const dt = P.dragon_types.first_two_share; this.dtypes = Object.keys(dt); this.dprob = norm(this.dtypes.map(k => dt[k]));
    /* fight players (opt-in, 13 Nov; research/sim4/s4_participants.py): every (side A set, side B set) pair's chance per window x kills group */
    this.FP = null;
    if(P.fight_players){ const fp = P.fight_players.players, subs = [], combos = (k, start, cur_) => { if(cur_.length === k){ subs.push(cur_.slice()); return; }
        for(let i = start; i < 5; i++){ cur_.push(i); combos(k, i + 1, cur_); cur_.pop(); } };
      for(let n_ = 1; n_ <= 5; n_++) combos(n_, 0, []);
      const pairs = []; for(let i = 0; i < 5; i++) for(let j = i + 1; j < 5; j++) pairs.push([i, j]);
      const WN_ = ["0-4", "5-9", "10-14", "15-24", "25+"], NBN_ = ["1", "2", "3+"], LWN_ = ["0-4", "5-9", "10-14", "15+"], probs = [];
      const sum = a => a.reduce((x, y) => x + y, 0);
      const WITH = {}, CROSS = {};
      LWN_.forEach(lw => { WITH[lw] = subs.map(s_ => sum(pairs.filter(([i, j]) => s_.includes(i) && s_.includes(j)).map(([i, j]) => fp.same_side_pair[lw][ROLES[i] + "+" + ROLES[j]])));
        CROSS[lw] = subs.map(a_ => subs.map(b_ => sum(a_.flatMap(i => b_.map(j => fp.across[lw][ROLES[i] + "~" + ROLES[j]]))))); });
      WN_.forEach((w_, wi_) => { const lw = LWN_[Math.min(wi_, 3)], within = WITH[lw], cross = CROSS[lw];
        NBN_.forEach(nb_ => { const ra = fp.role_A[w_ + "|" + nb_], rb = fp.role_B[w_ + "|" + nb_];
          const ua = subs.map((s_, q) => sum(s_.map(i => ra[ROLES[i]])) + within[q]), ub = subs.map((s_, q) => sum(s_.map(i => rb[ROLES[i]])) + within[q]);
          const u = []; ua.forEach((x, a_) => ub.forEach((y, b_) => u.push(x + y + cross[a_][b_])));
          const mx = Math.max(...u); probs.push(norm(u.map(x => Math.exp(x - mx)))); }); });
      this.FP = {subs, probs, idx: probs[0].map((_, q) => q), WN: WN_, k: P.fight_players.killer, v: P.fight_players.victim, a: P.fight_players.assist}; }
  }
  /* kill credit v2 (24 Nov; research/memory/m9_fit_credit.py, SIM_TABLES.credit): who is in a fight by kills groups 1, 2, 3-4, 5+;
     built once, the first time a run asks for it */
  credit2(){
    if(this.FP2 !== undefined) return this.FP2;
    const C = typeof window !== "undefined" && window.SIM_TABLES && window.SIM_TABLES.credit;
    if(!C || !this.FP){ this.FP2 = null; return null; }
    const fp = C.players, G = fp.kills_groups, subs = this.FP.subs, sum = a => a.reduce((x, y) => x + y, 0), probs = [];
    const pairs = []; for(let i = 0; i < 5; i++) for(let j = i + 1; j < 5; j++) pairs.push([i, j]);
    const WN_ = ["0-4", "5-9", "10-14", "15-24", "25+"], LWN_ = ["0-4", "5-9", "10-14", "15+"], WITH = {}, CROSS = {};
    LWN_.forEach(lw => { WITH[lw] = subs.map(s_ => sum(pairs.filter(([i, j]) => s_.includes(i) && s_.includes(j)).map(([i, j]) => fp.same_side_pair[lw][ROLES[i] + "+" + ROLES[j]])));
      CROSS[lw] = subs.map(a_ => subs.map(b_ => sum(a_.flatMap(i => b_.map(j => fp.across[lw][ROLES[i] + "~" + ROLES[j]]))))); });
    WN_.forEach((w_, wi_) => { const lw = LWN_[Math.min(wi_, 3)], within = WITH[lw], cross = CROSS[lw];
      G.forEach(nb_ => { const ra = fp.role_A[w_ + "|" + nb_], rb = fp.role_B[w_ + "|" + nb_];
        const ua = subs.map((s_, q) => sum(s_.map(i => ra[ROLES[i]])) + within[q]), ub = subs.map((s_, q) => sum(s_.map(i => rb[ROLES[i]])) + within[q]);
        const u = []; ua.forEach((x, a_) => ub.forEach((y, b_) => u.push(x + y + cross[a_][b_])));
        const mx = Math.max(...u); probs.push(norm(u.map(x => Math.exp(x - mx)))); }); });
    this.FP2 = {probs, ng: G.length, a: C.assist, ks: C.kill_side}; return this.FP2;
  }
  count(rng, mu, kind, m){
    const phi = g0(g0(this.P.dispersion || {}, kind, {}), phOf(m), 1);
    if(phi <= 1.01 || mu <= 0) return rng.poisson(mu);
    return rng.negbin(mu / (phi - 1), 1 / phi);
  }
  laneMean(x, z, m){ return ROLES.map((r, i) => { const [a, bz, bs, bc] = this.P.lanes[r][String(m)];
    return a + bz * z + bs * (x.skill_gap || [0, 0, 0, 0, 0])[i] + bc * (x["cg" + m] || [0, 0, 0, 0, 0])[i]; }); }

  /* x: {z, skill_gap[5], cg15[5], siege_d, obj_d, skirm_d, pace_s, siege_s, obj_s, ll_m0[5], ll_e0[5]}; log = keep the play-by-play */
  run(x, seed, log){
    const P = this.P, cal = this.cal, rng = RNG(seed);
    const z = x.z * cal.gain;
    const siege_d = x.siege_d || 0, obj_d = x.obj_d || 0, skirm_d = x.skirm_d || 0, pace_s = x.pace_s || 0, siege_s = x.siege_s || 0, obj_s = x.obj_s || 0;
    const TIM = cal.style_mode === "timing";
    let SPC = (P.segment_push && g0(cal, "seg_mode", "push") === "push") ? P.segment_push.coef : null;
    let SEGC = SPC != null ? SPC : (TIM ? P.segments_timing : P.segments), PUSHC = TIM ? P.base_push_timing : P.base_push.coef;
    const KSC = TIM ? P.kill_side_timing : P.kill_side, TAKC = TIM ? P.taker_timing : P.taker, FB = P.gold_feedback;
    if(g0(cal, "seg_lane_tier", "on") === "on" && P.segment_push_lane_tier){ SPC = P.segment_push_lane_tier.coef; SEGC = SPC; }
    let cutS = 99, cutB = 99;
    if(g0(cal, "push_fight", "off") === "on" && P.segment_push_fight){ SPC = P.segment_push_fight.coef; SEGC = SPC; PUSHC = P.base_push_fight.coef;
      cutS = P.segment_push_fight.clear_fight_cutoff || 99; cutB = P.base_push_fight.clear_fight_cutoff || 99; }
    if(g0(cal, "push_fight", "off") === "simple" && P.segment_push_fight_simple){ SPC = P.segment_push_fight_simple.coef; SEGC = SPC; PUSHC = P.base_push_fight_simple.coef; }
    const LL = (g0(cal, "lane_level", "off") === "on" && this.LL && x.ll_m0) ? this.LL : null;
    let laneEnd, lean = null;
    if(LL){ const nz = ROLES.map(() => rng.normal()), c = matVec(LL.chol, nz);
      laneEnd = ROLES.map((r, i) => x.ll_m0[i] + LL.z[i] * x.z + c[i]);
      lean = LL.ev == null ? laneEnd : ROLES.map((r, i) => x.ll_e0[i] + LL.zPre[i] * x.z);
    } else { const mu = this.laneMean(x, z, 15), nz = ROLES.map(() => rng.normal()), c = matVec(this.L15, nz), k = Math.sqrt(cal.lane_k);
      laneEnd = mu.map((v, i) => cal.lane_mu * v + k * c[i]); }
    /* lane-aware early kills (opt-in, 13 Nov): cal.early_kills = "on" with P.early_kills (research/sim4/s4_earlykills.py) */
    /* "on" = both parts; "pairs" = kill pairs and assists only; "counts" = early fight counts, types and sizes only */
    const EKM = g0(cal, "early_kills", "off"), EKC = EKM === "on" || EKM === "counts" || EKM === "on_flat", EK = ["on", "pairs", "pairs_flat", "on_flat"].includes(EKM) && !!P.early_kills, EKP = EK ? P.early_kills.pair : null, EKA = EK ? P.early_kills.assist : null;
    const EWN = ["0-4", "5-9", "10-14"], LANEID = [0, -1, 1, 2, 2], eLead = LL && LL.ev ? lean : null;
    /* events keep their order (opt-in, 13 Nov): each event happens no earlier than the one before it, so a minute's events keep the
       order the sim plays them and nothing comes after the Nexus. Same random draws; only the times (and what they feed) move. */
    const MT = (g0(cal, "game_memory", "on") === "on" && typeof window !== "undefined" && window.SIM_TABLES && window.SIM_TABLES.memory) || null;
    /* game memory: an event drawn no later than the one before comes the next second (the clock's step), not in the same second;
       base structures in one push are spaced by the real base gaps (below) */
    const EO = g0(cal, "event_order", "off") === "on"; let cur = 0;
    /* timing fixes (26 Nov, v54; research/memory/m12_fit_timing.py, tables SIM_TABLES.timing; on by default, Luke: new versions go
       into the app switched on). event_gap "v2": an event drawn no later than the last one placed comes a real gap after it (the gap
       between consecutive events in real games, under 60 s, by previous kind -> this kind and same / other team) in place of 1 s.
       Events that already carry a real gap from their own anchor keep their time ("anchored"): a fight's kills (real kill gaps from
       the fight's start) and the structures of a push after a won fight (real structure and base gaps from the fight's start, the
       way those gaps were measured: research/memory/build_memory_tables.py), so towers can fall during the fight as real ones do;
       the play-by-play is then sorted by time. The Nexus still comes after every event placed. opening "v2" (the fight-type model
       only): the early fight count has a term for each of minutes 0-4, and fights in minutes 0-4 start at real seconds of the
       minute. "off" for either plays v53 exactly. */
    const TMG = (typeof window !== "undefined" && window.SIM_TABLES && window.SIM_TABLES.timing) || null;
    const EG = (EO && MT && TMG && g0(cal, "event_gap", "v2") === "v2") ? TMG.gap_q : null;
    const OPN = (TMG && cal.fight_model === "typed" && EKC && g0(cal, "opening", "v2") === "v2") ? TMG : null;
    const PC = (EG && window.SIM_TABLES.push && g0(cal, "push_chain", "v2") === "v2") ? window.SIM_TABLES.push : null;
    /* fight window v1 (27 Nov, v55; research/memory/fight-window-plan.md, fitted by research/memory/m21_fight_window.py, tables
       SIM_TABLES.window; on by default, Luke: new versions go into the app switched on). After every won fight the winners take
       objectives one at a time, or reset: stage 1 (take something or reset) and stage 2 (which one, among those up) are fitted on real
       won fights from players alive on each side, seconds until the first and the last dead loser is back (the death timers), the step,
       gold lead, v1, own buffs, game time and what is up; each take falls a real time later (by objective and players alive). The Nexus
       falls only before the losers are all back. Options: dragon, elder, baron, herald, grubs, an inhibitor, a nexus tower, the Nexus;
       lane towers stay on the segment draws. The per-minute base push (winner's team-minutes) and monster draws (all minutes) skip
       the minutes a window covers and use tables refitted without them. cal.fight_window = "off" plays v54 exactly. */
    const FW = (MT && g0(cal, "fight_window", "v1") === "v1" && window.SIM_TABLES.window) ? window.SIM_TABLES.window : null;
    const winM = [new Set(), new Set()], winAny = new Set(), windows = [];
    /* structure rules v1 (28 Nov, v56; research/memory/structure-rules-plan.md parts 1-2; on by default, Luke: new versions go into the
       app switched on; needs game memory). Part 1: after a window's first take, each take time is drawn from the part of its real time
       table at or after the previous take (one draw, rescaled), so takes keep their order. Part 2: base structures follow the state at
       the second they fall: a nexus tower only while an inhibitor is down then, the Nexus only while an inhibitor is down and no nexus
       tower stands then, an inhibitor only while it is up then. cal.structure_rules = "off" plays v55 exactly. */
    const SR = !!MT && g0(cal, "structure_rules", "v1") === "v1";
    /* structure rules v1, part 3 (outside-window chains, decision B2; fitted by research/memory/m26_outside_tables.py, the fixed joint
       model of m25): every base structure a side takes outside its own won-fight windows and chains (a T3 from the segment draws, or
       the base push's first structure) starts a chain the window model runs from that take, with steps from 1 and the fitted outside
       shifts added to its terms (take or reset; which option). The per-minute base push and monster draws then skip the chain's minutes
       and use FW.outside's tables, refitted without them. Needs the fight window. */
    const FWO = (SR && FW && FW.outside) ? FW.outside : null;
    /* open-base finishing v1 (29 Nov, v58; research/memory/open-base-plan.md, fitted by research/memory/m42_open_base_fit.py, tables
       SIM_TABLES.open; on by default, Luke: new versions go into the app switched on). A: a window after a won fight that starts with 0-1
       structures left to the enemy Nexus uses the window model plus a fitted shift (stage 1 take or reset, stage 2 which), fitted on real
       0-1-left won fights and shrunk toward the window model. B: the follow-up draw (v57) also reads slices with nobody more dead and a lane
       open for the better-placed side, with a fitted open-base fight chance; today's fights in those slices are dropped, as for v57's
       follow-ups. cal.open_window / cal.open_fights = "off" play v57 exactly. */
    const OT = (typeof window !== "undefined" && window.SIM_TABLES && window.SIM_TABLES.open) || null;
    const WOa = (FW && OT && g0(cal, "open_window", "v1") === "v1") ? OT.window_open : null;
    const WO = WOa ? {left_max: WOa.left_max, S1: Object.fromEntries(Object.keys(FW.stage1).map(k => [k, FW.stage1[k] + (WOa.stage1_shift[k] || 0)])),
      S2: Object.fromEntries(Object.keys(FW.stage2).map(o => [o, Object.fromEntries(Object.keys(FW.stage2[o]).map(k => [k, FW.stage2[o][k] + ((WOa.stage2_shift[o] || {})[k] || 0)]))]))} : null;
    const HO = (OT && g0(cal, "open_fights", "v1") === "v1") ? OT.hazard_open : null;
    /* take rules v1 (29 Nov, v58; research/memory/kill-shape-plan.md, the sim audit m49): nothing is taken by a side with nobody alive at
       that second (the per-minute lane-tower, base push and monster draws, and windows), and a window takes a monster only at or after
       it spawns (its take time is drawn from the part of the real take-time table at or after the spawn). cal.take_rules = "off" plays v57
       exactly. */
    const TR = !!MT && g0(cal, "take_rules", "v1") === "v1";
    const allDeadAt = (sd, t) => DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length >= 5;
    const monSpawn = k => k === "dragon" || k === "elder" ? nxt.dragon : k === "baron" ? nxt.baron : k === "herald" ? SPAWN.herald : k === "grub" ? SPAWN.grub : null;
    const spans = [[], []], t3T = [[-1, -1, -1], [-1, -1, -1]];   /* windows and chains as [start, end] per side; each lane's T3 fall time */
    const inSpan = (s, t) => spans[s].some(([a, b]) => a <= t && t <= b);
    let curK = null, curS = null;
    const gapAfter = (kind, side) => { const q = EG[`${curK}>${kind}|${side == null || curS == null ? "any" : side === curS ? "same" : "other"}`] || EG[`${curK}>${kind}|any`];
      return cur + (q ? quant(q, rng.random()) : 1); };
    const at = (d, kind, side, anchored) => {
      if(!EG) return !EO ? d : (cur = (MT && cur > 0 && d <= cur) ? cur + 1 : Math.max(cur, d));
      if(cur > 0 && d <= cur && !anchored) d = gapAfter(kind, side);
      if(d >= cur){ cur = d; curK = kind; curS = side; }
      return d; };
    /* game memory: who is dead until when (official timer from each role's level at that time); the last fight's winner */
    const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [];   /* DI: every death as [side, time, respawn] (follow-up fights read who is dead at a second) */
    const levelAt = (i, t) => { const c = MT.role_xp[ROLES[i]];
      const xp = t <= 1500 ? (t <= 600 ? c[0] * t / 600 : t <= 900 ? c[0] + (c[1] - c[0]) * (t - 600) / 300 : t <= 1200 ? c[1] + (c[2] - c[1]) * (t - 900) / 300 : c[2] + (c[3] - c[2]) * (t - 1200) / 300)
        : Math.min(MT.level_xp[17], c[3] + (c[3] - c[2]) / 300 * (t - 1500));
      let lv = 0; for(const x of MT.level_xp) if(xp >= x) lv++; return Math.max(1, Math.min(18, lv)); };
    const deathWait = (i, t) => BASE_WAIT[levelAt(i, t) - 1] * (1 + timeFactor(t));
    let lastFight = null; const nxDown = [[], []], nxHist = [[], []];   /* nxHist: every nexus tower fall time, never pruned (structure rules v1) */
    const FPon = g0(cal, "fight_players", "off") === "on" && !!this.FP;  /* who is in each fight (13 Nov): kills and assists only among them */
    /* kill credit v2 (24 Nov; on by default from v53, Luke: new versions go into the app switched on; needs fight players and game
       memory): who is in a fight by kills groups 1, 2, 3-4, 5+; who wins each kill also reads the players alive on each side (steps for
       -3..+3); assists can go to players killed earlier in the fight, with terms for fight size, side B (the side without the fight's
       first kill) and having died. cal.kill_credit = "off" plays v51 exactly (for replay checks). */
    const KC2 = (FPon && MT && g0(cal, "kill_credit", "v2") === "v2") ? this.credit2() : null;
    const SZN = ["1", "2", "3-4", "5-6", "7+"], szOf = n_ => n_ === 1 ? 0 : n_ === 2 ? 1 : n_ <= 4 ? 2 : n_ <= 6 ? 3 : 4;
    /* v64 (3 Dec; Luke: "Keep A, fix sim ADCs", "Yes, build v64"; research/pog/m66-m68): the sim's late fights gave fewer assists than
       real ones (assists per kill after minute 20: 2.3-2.4 v 2.5-2.7), so winning ADCs' kill participation and ratings came out low.
       fp_alive "v1": a fight's players are drawn only among those alive at its start (real fight players are alive by definition; the
       old draw put 3-6% still-dead players into late fights, then dropped them). push_assists "v2": kills inside a Nexus push take their
       assists from the fitted assist model (kill credit v2: window, role, lanes, size = kills in that stretch, defenders as side B, died
       earlier / already in a kill this push) instead of the flat per-role chance. vision "v2": vision a minute by role and result
       (SIM_TABLES.vision, research/pog/m69_vision_tables.py). Each "off" replays v63. */
    const FPA = FPon && g0(cal, "fp_alive", "v1") === "v1", PA = !!KC2 && g0(cal, "push_assists", "v2") === "v2";
    const VIS = g0(cal, "vision", "v2") === "v2" && window.SIM_TABLES && window.SIM_TABLES.vision ? window.SIM_TABLES.vision : null;
    const pickAlive = (FPd, pr, s_, o_, dead_) => { const okS = FPd.subs.map(q => q.every(i => !dead_[s_].has(i))), okO = FPd.subs.map(q => q.every(i => !dead_[o_].has(i))), id = [], wt = [];
      FPd.idx.forEach((ci, q) => { if(okS[Math.floor(ci / 31)] && okO[ci % 31]){ id.push(ci); wt.push(pr[q]); } });
      return id.length && wt.some(x => x > 0) ? rng.pick(id, norm(wt)) : rng.pick(FPd.idx, pr); };
    const aliveStep = d_ => { const c = Math.max(-3, Math.min(3, d_)); return c === 0 ? 0 : (FF ? FF.ks : KC2.ks)["alive_diff " + (c > 0 ? "+" : "") + c]; };   /* follow-up fights v1: refitted with the fight edge */
    /* the game's first dragon has its own fitted taker (opt-in, 13 Nov; research/sim4/s4_firstdragon.py) */
    const FDT = (g0(cal, "first_dragon_taker", "off") === "on" && P.taker_first_dragon) ? P.taker_first_dragon[TIM ? "timing" : "side"] : null;
    const farm = [0, 0, 0, 0, 0], gold = [0, 0, 0, 0, 0];
    const mk = () => [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
    const K = mk(), D = mk(), A = mk(), SOLO = mk();
    const seg = [[0, 0, 0], [0, 0, 0]], prevseg = [[0, 0, 0], [0, 0, 0]], inhibBack = [[-1, -1, -1], [-1, -1, -1]], inhibFall = [[-1, -1, -1], [-1, -1, -1]];
    const openT = [[null, null, null], [null, null, null]], lastBase = [-1e9, -1e9];
    const nxTowers = [2, 2], drag = [[], []], soul = [null, null], elderN = [0, 0], barons = [0, 0], grubs = [0, 0], heralds = [0, 0];
    const towers = [0, 0], inhibs = [0, 0], first = {}, ftime = {}, firstLane = {};
    const baronUntil = [-1, -1], elderUntil = [-1, -1], heraldT = [-1e9, -1e9];
    const nxt = {dragon: SPAWN.dragon, grub: SPAWN.grub, herald: SPAWN.herald, baron: SPAWN.baron};
    const takenOnce = {grub: false, herald: false};
    let elderMode = false, soulType = null; const dragSeq = [];
    /* dragon rift v1 (v62, research/memory/m63_dragon_rift.py; Luke: "research 1 2 3 and fix what you can"): the rift element (third
       dragon on) is a new element, never one of the first two (real games: 2,709 of 2,713 major-league games with 3+ dragons fit), drawn
       from the other four by the same first-two shares. cal.dragon_rift = "off" draws it from all six as before (replays v61). */
    const RIFT = g0(cal, "dragon_rift", "v1") === "v1";
    const steps = [], gdAt = {}, kd = {}, killLog = [], fights = []; let fid = 0; let winner = null, tEnd = null, prevNf = 0, net = 0, prevNet = 0, gd = 0, m = 0;
    const val = P.gold;
    const sd = s => s === 0 ? 1 : -1;
    const addGold = (side, amount) => { if(LL && m < 15) return; const w = m < 15 ? this.swLane : this.swLate; for(let i = 0; i < 5; i++) gold[i] += sd(side) * amount * w[i]; };
    const note = (t, side, kind, text, who) => { if(log) steps.push(Object.assign({t: Math.floor(t), side: side == null ? "" : ["blue", "red"][side], kind, text}, who || {})); };
    const setd = (o, k, v) => { if(!(k in o)) o[k] = v; };
    /* fight window: what is up for side s at time t, and structures left to the Nexus (null while no lane is open) */
    /* structure rules v1: state at second t (an inhibitor or nexus tower placed later in time counts as standing until it falls) */
    const inhibDown = (s, li, t) => inhibFall[s][li] <= t && t < inhibBack[s][li];
    /* (from the full history: a take can be placed before the minute's start, after the minute-start respawn has pruned nxDown) */
    const nxStanding = (s, t) => 2 - nxHist[s].filter(x => x <= t && t < x + NEXUS_TURRET_BACK).length;   /* standing at t */
    const nxLeft = (s, t) => 2 - nxHist[s].filter(x => t < x + NEXUS_TURRET_BACK).length;                /* not yet taken or claimed */
    const fwAvail = (s, t) => { const A = {dragon: !elderMode && nxt.dragon <= t, elder: elderMode && nxt.dragon <= t, baron: nxt.baron <= t,
        herald: !takenOnce.herald && t >= SPAWN.herald, grub: !takenOnce.grub && t >= SPAWN.grub};
      const open = [0, 1, 2].filter(li => seg[s][li] >= 15 && (!SR || t3T[s][li] <= t));   /* structure rules v1: the T3 has fallen by t */
      if(SR){ const dn = [0, 1, 2].some(li => inhibDown(s, li, t)), ns = nxStanding(s, t);
        A.inhib = open.some(li => inhibBack[s][li] <= t); A.nxt = dn && nxLeft(s, t) > 0; A.nexus = dn && ns === 0;
        return [A, open.length ? ns + (dn ? 0 : 1) : null]; }
      const dn = [0, 1, 2].some(li => inhibBack[s][li] > t);
      A.inhib = open.some(li => inhibBack[s][li] <= t); A.nxt = dn && nxTowers[s] > 0; A.nexus = dn && nxTowers[s] === 0;
      return [A, open.length ? nxTowers[s] + (dn ? 0 : 1) : null]; };
    /* a take inside a window: the same effects as the per-minute draws (the winners take it, so no taker draw) */
    const fwTake = (k, s, tt, ta) => {
      if(k === "dragon"){ let ty;
        if(dragSeq.length < 2){ const opts = this.dtypes.map((t, i) => i).filter(i => !dragSeq.includes(this.dtypes[i])); ty = this.dtypes[rng.pick(opts, norm(opts.map(i => this.dprob[i])))]; }
        else { if(soulType == null){ soulType = this.dtypes[RIFT ? (ro => rng.pick(ro, norm(ro.map(i => this.dprob[i]))))(this.dtypes.map((t, i) => i).filter(i => !dragSeq.includes(this.dtypes[i]))) : rng.pick(this.dtypes.map((t, i) => i), this.dprob)]; } ty = soulType; }
        dragSeq.push(ty); drag[s].push(ty); addGold(s, val.dragon_n);
        setd(first, "dragon", s); setd(ftime, "dragon", tt); note(tt, s, "dragon", `${ty} dragon`);
        if(drag[s].length >= 4 && !elderMode){ soul[s] = ty; elderMode = true; note(tt, s, "soul", `${ty} soul`); }
        nxt.dragon = tt + (elderMode ? 360 : 300); }
      else if(k === "elder"){ elderN[s]++; elderUntil[s] = tt + ELDER_BUFF; nxt.dragon = tt + 360; setd(first, "elder", s); note(tt, s, "elder", "Elder Dragon"); }
      else if(k === "baron"){ barons[s]++; baronUntil[s] = tt + BARON_BUFF; nxt.baron = tt + 360; addGold(s, val.baron); setd(first, "baron", s); setd(ftime, "baron", tt); note(tt, s, "baron", "Baron Nashor"); }
      else if(k === "grub"){ takenOnce.grub = true; const nOwn = rng.random() < P.grubs_split.one_team_all ? 3 : 2;
        grubs[s] += nOwn; grubs[1 - s] += 3 - nOwn; setd(first, "grub", s); addGold(s, val.grub * nOwn); addGold(1 - s, val.grub * (3 - nOwn)); note(tt, s, "grubs", `${nOwn} void grubs`); }
      else if(k === "herald"){ takenOnce.herald = true; heralds[s]++; heraldT[s] = tt; setd(first, "herald", s); addGold(s, val.herald); note(tt, s, "herald", "Rift Herald"); }
      else if(k === "inhib"){ const li = rng.pickUniform([0, 1, 2].filter(l => seg[s][l] >= 15 && (SR ? inhibBack[s][l] <= tt && t3T[s][l] <= tt : inhibBack[s][l] <= Math.max(tt, ta))));   /* up when chosen (a take time can be drawn just before the step) */ inhibBack[s][li] = tt + INHIB_BACK; inhibFall[s][li] = tt; inhibs[s]++;
        addGold(s, val.inhib); lastBase[s] = 60 * Math.floor(tt / 60); note(tt, s, "inhib", `inhibitor ${LANES[li]}`); }
      else if(k === "nxt"){ nxTowers[s]--; towers[s]++; addGold(s, val.tower); nxDown[s].push(tt); nxHist[s].push(tt); lastBase[s] = 60 * Math.floor(tt / 60); note(tt, s, "tower", "nexus tower"); }
      else if(k === "nexus"){ winner = s; tEnd = tt; note(tt, s, "nexus", "Nexus"); } };
    /* the window after a won fight: w won, the fight started at tf, its last kill at t1 */
    /* outside = 1: an outside-window chain from a base structure taken at t1 (= tf), steps from j0 = 1, the outside shifts added */
    const fwRun = (w, tf, t1, outside = 0, j0 = 0) => {
      const OPEN = !!WO && !outside && (fwAvail(w, tf)[1] ?? 9) <= WO.left_max, o = 1 - w, sg = sd(w), S1 = OPEN ? WO.S1 : FW.stage1, S2 = OPEN ? WO.S2 : FW.stage2, rec = log ? {f: outside ? null : fid - 1, t0: Math.floor(tf), t1: Math.floor(t1), w: ["blue", "red"][w]} : null;
      if(rec && outside) rec.outside = true;
      if(rec){ const [A0, left0] = fwAvail(w, tf); rec.left = left0; rec.up = A0; }
      let ta = t1; const took = [];
      for(let j = j0; j < j0 + 8; j++){
        const [A] = fwAvail(w, ta), up = FW.options.filter(k => A[k]);
        const ownA = 5 - respawn[w].filter(r => r > ta).length, enA = 5 - respawn[o].filter(r => r > ta).length;
        const back = respawn[o].filter(r => r > ta).sort((a, b) => a - b), fb = back.length ? back[0] - ta : 0, ab = back.length ? back[back.length - 1] - ta : 0;
        if(rec && j === 0) rec.alive = [ownA, enA];
        if(!up.length) break;
        const L1 = S1 => S1.intercept + S1.own_alive * ownA + S1.enemy_alive * enA + S1.per_10s_until_first_back * fb / 10 + S1.per_10s_until_all_back * ab / 10
          + S1["step 1"] * (j === 1) + S1["step 2+"] * (j >= 2) + S1.per_1k_lead * clamp(sg * gd / 1000, -15, 15) + S1.per_v1_logit * sg * z
          + S1.baron_buff * (baronUntil[w] > ta) + S1.elder_buff * (elderUntil[w] > ta) + S1["from 25"] * (ta >= 1500) + S1["from 35"] * (ta >= 2100)
          + FW.options.reduce((a, k) => a + S1["up_" + k] * (A[k] ? 1 : 0), 0);
        const L2 = (S2, k) => S2[k].intercept + S2[k].per_alive_diff * (ownA - enA) + S2[k].per_10s_until_all_back * ab / 10;
        const x1 = outside ? L1(S1) + L1(FWO.stage1) : L1(S1);
        if(rng.random() >= sig(x1)) break;
        const u = up.map(k => outside ? L2(S2, k) + L2(FWO.stage2, k) : L2(S2, k)), mx = Math.max(...u);
        const k = rng.pick(up, norm(u.map(v => Math.exp(v - mx))));
        const d = ownA - enA, TQ = FW.take_q[k] || {}, q = TQ[d >= 3 ? "ahead 3+" : d >= 1 ? "ahead 1-2" : "even or behind"] || TQ.pooled || FW.take_q.all;
        const u0 = rng.random(), spT = TR ? monSpawn(k) : null, lo0 = (SR && (took.length || outside)) ? qcdf(q, 0) : 0, lo = spT != null ? Math.max(lo0, qcdf(q, spT - ta)) : lo0;   /* take rules v1: a monster at or after it spawns */   /* structure rules v1: after a take (an outside chain's anchor is one), only times at or after it */
        let tk = ta + quant(q, lo + u0 * (1 - lo));
        if(SR){   /* structure rules v1: the structure must be hittable at the second it falls, else the window resets */
          const dnT = [0, 1, 2].some(li => inhibDown(w, li, tk));
          if(k === "nxt" && !(dnT && nxLeft(w, tk) > 0)) break;
          if(k === "nexus" && !(dnT && nxStanding(w, tk) === 0)) break;
          if(k === "inhib" && ![0, 1, 2].some(li => seg[w][li] >= 15 && t3T[w][li] <= tk && inhibBack[w][li] <= tk)) break; }
        if(TR && allDeadAt(w, tk)) break;   /* take rules v1: nothing taken with nobody alive */
        if(k === "nexus"){ const allBack = back.length ? back[back.length - 1] : ta;
          if(tk >= allBack) break;
          if(cur > 0 && tk <= cur){ tk = EG ? gapAfter("structure", w) : cur + 1; if(tk >= allBack) break;
            if(SR && (nxStanding(w, tk) > 0 || ![0, 1, 2].some(li => inhibDown(w, li, tk)))) break; }   /* the Nexus comes after every event placed */
          took.push(k); fwTake(k, w, at(tk, "structure", w, true)); break; }
        took.push(k); fwTake(k, w, at(tk, k === "inhib" || k === "nxt" ? "structure" : "monster", w, true), ta); ta = Math.max(ta, tk);
      }
      for(let mm = Math.floor(tf / 60); mm <= Math.floor(Math.max(ta, t1) / 60); mm++){ winM[w].add(mm); winAny.add(mm); }
      if(SR) spans[w].push([tf, Math.max(ta, t1)]);
      if(rec){ rec.took = took; windows.push(rec); } };
    /* Nexus push v1 (3 Dec, v59; research/memory/nexus-push-plan.md, tables SIM_TABLES.nexus_push built by research/memory/m60_push_tables.py
       from m56_push_app_fit.py and m58_push_kills.py; on by default, Luke: new versions go into the app switched on). After every won fight
       with an enemy T3 down at its last kill, a push is drawn with the fitted chance (label A1: the winners' Nexus falls in the chain of
       events from the last kill; inputs at the last kill: nexus towers down, inhibitors down, losers and winners alive, seconds until the
       first and the last loser is back, gold lead, v1, Baron / Elder buff, from 25, from 35). A push takes what stands before the Nexus
       (an inhibitor if none is down, the nexus towers standing), then the Nexus, each a real take time later (the window's take-time
       tables, at or after the previous take); a take not possible at its drawn second re-decides from there; nothing with all 5 dead;
       at most 8 steps. No push: the fight window as v58. push_kills "v1": before each take, each side's kills in the stretch since the
       last one are drawn from the fitted Poisson count (log push length, defenders and attackers alive at the last kill, defenders back
       so far), at uniform seconds, credited as any kill (box score, gold, respawn, play-by-play). cal.nexus_push = "off" plays v58
       exactly; cal.push_kills = "off" pushes with no kills. Needs the fight window and structure rules.
       push_kills "v2" (v61, on; research/memory/m61_push_kills_check.js): the first stretch draws MU(b), not MU(b) - MU(0), so a
       push's kills add up to the fit's MU(L) (v1 never drew MU(0): 0.16 attackers' kills per push). push_kills "v1" replays v59. */
    const PUSH = (FW && SR && g0(cal, "nexus_push", "v1") === "v1" && window.SIM_TABLES.nexus_push) ? window.SIM_TABLES.nexus_push : null, pushLog = [];
    const pushRun = (w, tf, t1) => {
      if(fwAvail(w, t1)[1] == null) return false;
      const o = 1 - w, sg = sd(w), C = PUSH.check;
      const ownA = 5 - respawn[w].filter(r => r > t1).length, enA = 5 - respawn[o].filter(r => r > t1).length;
      const back = respawn[o].filter(r => r > t1).sort((a, b) => a - b), fb = back.length ? back[0] - t1 : 0, ab = back.length ? back[back.length - 1] - t1 : 0;
      const nxd = 2 - nxStanding(w, t1), inh = [0, 1, 2].filter(li => inhibDown(w, li, t1)).length;
      const x = C.intercept + C["1 nexus tower down"] * (nxd === 1) + C["2 nexus towers down"] * (nxd === 2) + C["inhibitors down"] * inh + C["losers alive"] * enA + C["winners alive"] * ownA
        + C.per_10s_until_first_back * fb / 10 + C.per_10s_until_all_back * ab / 10 + C.per_1k_lead * clamp(sg * gd / 1000, -15, 15) + C.per_v1_logit * sg * z
        + C.baron_buff * (baronUntil[w] > t1) + C.elder_buff * (elderUntil[w] > t1) + C["from 25"] * (t1 >= 1500) + C["from 35"] * (t1 >= 2100);
      const pp = sig(x), go = rng.random() < pp, L = {t1, w, p: pp, push: go, la: enA, took: [], end: null};
      if(log) pushLog.push(L);
      if(!go) return false;
      let ta = t1, kT = t1; L.kills = [0, 0];
      const PKV = g0(cal, "push_kills", "v2"), PK = (PKV === "v1" || PKV === "v2") ? PUSH.kills : null, backs = respawn[o].filter(r => r > t1);
      const MU = (C, Lx) => Math.exp(C.intercept + C["log push length (s/10 + 1)"] * Math.log(Lx / 10 + 1) + C["defenders alive at t1"] * enA + C.returners * backs.filter(r => r < t1 + Lx).length + C["attackers alive at t1"] * ownA);
      const pDied = [new Set(), new Set()], pInv = [new Set(), new Set()], WNP = ["0-4", "5-9", "10-14", "15-24", "25+"];
      const pushAst = (s, k, v, t, nb, aliveK) => { const fb = KC2.a, mm = t / 60, wn_ = WNP[mm < 5 ? 0 : mm < 10 ? 1 : mm < 15 ? 2 : mm < 25 ? 3 : 4], sz = szOf(Math.max(1, nb));
        return [0, 1, 2, 3, 4].filter(i => i !== k && (aliveK.includes(i) || pDied[s].has(i)) && rng.random() < sig(fb["window " + wn_] + (i ? fb["role " + ROLES[i]] : 0)
          + fb.same_lane_as_killer * (LANEID[i] >= 0 && LANEID[i] === LANEID[k]) + fb.same_lane_as_victim * (LANEID[i] >= 0 && LANEID[i] === LANEID[v])
          + (sz ? fb["size " + SZN[sz]] : 0) + fb.side_B * (s !== w) + fb.died_earlier_in_fight * pDied[s].has(i) + fb.already_in_a_kill * pInv[s].has(i))); };
      const pushKills = (a, b) => { if(!PK || b <= a) return; const evs = [];
        for(const [s, C] of [[w, PK.att], [o, PK.def]]){ const n = rng.poisson(Math.max(0, MU(C, b - t1) - (PKV === "v2" && a <= t1 ? 0 : MU(C, a - t1)))); for(let i = 0; i < n; i++) evs.push([rng.uniform(a, b), s]); }
        evs.sort((x, y) => x[0] - y[0]);
        for(let [t, s] of evs){ const vs = 1 - s;
          if(cur > 0 && t <= cur){ t = EG ? gapAfter("kill", s) : cur + 1; if(t >= b) continue; }
          const aliveV = [0, 1, 2, 3, 4].filter(i => respawn[vs][i] <= t), aliveK = [0, 1, 2, 3, 4].filter(i => respawn[s][i] <= t);
          if(!aliveV.length || !aliveK.length) continue;
          const v = rng.pick(aliveV, norm(aliveV.map(i => this.dw[i]))), k = rng.pick(aliveK, norm(aliveK.map(i => this.kw[i])));
          const ast = PA ? pushAst(s, k, v, t, evs.length, aliveK) : aliveK.filter(i => i !== k && rng.random() < this.ap[i]);
          if(PA){ pDied[vs].add(v); pInv[s].add(k); ast.forEach(i => pInv[s].add(i)); }
          K[s][k]++; D[vs][v]++; ast.forEach(i => A[s][i]++); if(!ast.length) SOLO[s][k]++;
          addGold(s, val.kill); net += sd(s);
          const tq = at(t, "kill", s, true); respawn[vs][v] = tq + deathWait(v, tq); DI.push([vs, tq, respawn[vs][v], v]); killLog.push([tq, s, k, v, ast]);
          note(tq, s, "kill", `${ROLES[k]} kills ${ROLES[v]}` + (ast.length ? "" : " (solo)"), {k, v, ast, f: fid - 1}); L.kills[s === w ? 0 : 1]++; } };
      for(let j = 0; j < 8 && winner == null; j++){
        const dn = [0, 1, 2].some(li => inhibDown(w, li, ta)), k = !dn ? "inhib" : nxStanding(w, ta) > 0 ? "nxt" : "nexus";
        if(k === "inhib" && ![0, 1, 2].some(li => seg[w][li] >= 15 && t3T[w][li] <= ta && inhibBack[w][li] <= ta)){ L.end = "no inhibitor to take"; break; }
        const d = (5 - respawn[w].filter(r => r > ta).length) - (5 - respawn[o].filter(r => r > ta).length);
        const TQ = FW.take_q[k] || {}, q = TQ[d >= 3 ? "ahead 3+" : d >= 1 ? "ahead 1-2" : "even or behind"] || TQ.pooled || FW.take_q.all;
        const lo = qcdf(q, 0); let tk = ta + quant(q, lo + rng.random() * (1 - lo));
        pushKills(kT, tk); kT = Math.max(kT, tk);
        if(TR && allDeadAt(w, tk)){ L.end = "all dead"; break; }
        const dnT = [0, 1, 2].some(li => inhibDown(w, li, tk));
        if(k === "nxt" && !(dnT && nxLeft(w, tk) > 0)){ ta = tk; continue; }
        if(k === "inhib" && ![0, 1, 2].some(li => seg[w][li] >= 15 && t3T[w][li] <= tk && inhibBack[w][li] <= tk)){ ta = tk; continue; }
        if(k === "nexus"){ if(!(dnT && nxStanding(w, tk) === 0)){ ta = tk; continue; }
          if(cur > 0 && tk <= cur){ tk = EG ? gapAfter("structure", w) : cur + 1; if(nxStanding(w, tk) > 0 || ![0, 1, 2].some(li => inhibDown(w, li, tk))){ ta = tk; continue; } }
          L.took.push(k); fwTake(k, w, at(tk, "structure", w, true)); L.end = "Nexus"; ta = tk; break; }
        L.took.push(k); fwTake(k, w, at(tk, "structure", w, true), ta); ta = Math.max(ta, tk);
      }
      if(L.end == null) L.end = "8 steps";
      L.len = ta - t1;
      for(let mm = Math.floor(tf / 60); mm <= Math.floor(Math.max(ta, t1) / 60); mm++){ winM[w].add(mm); winAny.add(mm); }
      spans[w].push([tf, Math.max(ta, t1)]);
      if(log) windows.push({f: fid - 1, t0: Math.floor(tf), t1: Math.floor(t1), w: ["blue", "red"][w], push: true, took: L.took});
      return true; };
    /* follow-up fights v1 (29 Nov, v57; research/memory/fight-start-plan.md, fitted by research/memory/m39_fight_follow_app.py, tables
       SIM_TABLES.follow; on by default, Luke: new versions go into the app switched on). Every 10 s slice from minute 14, at least 20 s
       after the last kill, with one side more players dead: a fitted chance that a fight starts in it (today's count inputs + the dead
       edge, the ahead side's structures left, seconds until the trailing side is all back), run by this minute's fight code. Today's
       count stays as it is, and today's fights that start in such a slice are dropped (the slices are the hazard's).
       Who wins each kill also reads the fight's dead edge at its start, fitted together with kill credit's alive steps.
       cal.fight_follow = "off" plays v56 exactly. Needs game memory, kill credit v2 and opening v2. */
    const FF = (MT && KC2 && OPN && g0(cal, "fight_follow", "v1") === "v1" && window.SIM_TABLES.follow) ? window.SIM_TABLES.follow : null;
    const deadAt = (x, t) => DI.filter(d => d[0] === x && d[1] <= t && t < d[2]);
    const lastKill = t => killLog.reduce((a, e) => e[0] < t ? Math.max(a, e[0]) : a, -1e9);   /* the last kill before t (fights placed later in the minute don't count) */
    const fuState = t => { const db = deadAt(0, t).length, dr = deadAt(1, t).length, e = Math.abs(db - dr);
      if(!e){ if(!HO) return null; const rk = L => L == null ? 0 : L === 3 ? 1 : L === 2 ? 2 : 3, L0 = fwAvail(0, t)[1], L1 = fwAvail(1, t)[1], Lb = rk(L0) >= rk(L1) ? L0 : L1;   /* open-base fights v1 */
        if(Lb == null) return null; return {e: 0, bs: Lb === 3 ? "3" : Lb === 2 ? "2" : "01", back: 0}; }
      const ah = db < dr ? 0 : 1, L = fwAvail(ah, t)[1], back = deadAt(1 - ah, t).map(d => d[2] - t);
      return {e: Math.min(e, 3), bs: L == null ? "none" : L === 3 ? "3" : L === 2 ? "2" : "01", back: back.length ? Math.max(...back) : 0}; };
    const fuX0 = (t, st) => { const C = HO, mm = t / 60;   /* open-base fights v1: nobody more dead, a lane open */
      const monUp = (nxt.dragon != null && nxt.dragon <= t) || (nxt.baron != null && nxt.baron <= t), buffUp = baronUntil[0] > t || baronUntil[1] > t || elderUntil[0] > t || elderUntil[1] > t;
      const k2 = killLog.filter(e_ => e_[0] >= t - 120 && e_[0] < t).length;
      return C.intercept + C["minute 20-25"] * (mm >= 20 && mm < 25) + C["minute 25-30"] * (mm >= 25 && mm < 30) + C["minute 30-35"] * (mm >= 30 && mm < 35) + C["minute 35-999"] * (mm >= 35)
        + C.per_1k_abs_lead * Math.min(Math.abs(gd) / 1000, 15) + C.monster_up * monUp + C.buff_up * buffUp + C.log1p_kills_last_2min * Math.log1p(k2) + C.pace_style * pace_s
        + C["base 3 left"] * (st.bs === "3") + C["base 2 left"] * (st.bs === "2") + C["base 0-1 left"] * (st.bs === "01"); };
    const fuX = (t, st) => { if(st.e === 0) return fuX0(t, st); const C = FF.hazard, mm = t / 60, e = st.e, B3 = st.bs === "3", B2 = st.bs === "2", B01 = st.bs === "01";
      const monUp = (nxt.dragon != null && nxt.dragon <= t) || (nxt.baron != null && nxt.baron <= t), buffUp = baronUntil[0] > t || baronUntil[1] > t || elderUntil[0] > t || elderUntil[1] > t;
      const k2 = killLog.filter(e_ => e_[0] >= t - 120 && e_[0] < t).length;
      return C.intercept + C["minute 20-25"] * (mm >= 20 && mm < 25) + C["minute 25-30"] * (mm >= 25 && mm < 30) + C["minute 30-35"] * (mm >= 30 && mm < 35) + C["minute 35-999"] * (mm >= 35)
        + C.per_1k_abs_lead * Math.min(Math.abs(gd) / 1000, 15) + C.monster_up * monUp + C.buff_up * buffUp + C.log1p_kills_last_2min * Math.log1p(k2) + C.pace_style * pace_s
        + C["edge 1"] * (e === 1) + C["edge 2"] * (e === 2) + C["edge 3+"] * (e === 3) + C["base 3 left"] * B3 + C["base 2 left"] * B2 + C["base 0-1 left"] * B01
        + C["edge x 3 left"] * B3 + C["edge x 2 left"] * B2 + C["edge x 0-1 left"] * B01 + C["edge count x 0-1 left"] * e * B01 + C.per_10s_until_trailing_all_back * st.back / 10; };
    const fuCovered = t => !!FF && t >= FF.from_s && t - lastKill(t) >= FF.gap_s && fuState(t) != null;

    for(m = 0; m <= cal.max_min; m++){
      const t0 = 60 * m;
      const laneLead = (s, L) => sd(s) * LANE_ROLES[L].reduce((a, i) => a + farm[i] + gold[i], 0);
      gd = 0; for(let i = 0; i < 5; i++) gd += farm[i] + gold[i]; gdAt[m] = gd;
      if(m === 5 || m === 10 || m === 15) kd["roles" + m] = farm.map((f, i) => f + gold[i]);
      if(m === 15) kd.kd15 = ROLES.map((r, i) => (K[0][i] - D[0][i]) - (K[1][i] - D[1][i]));
      const roleLead = farm.map((f, i) => f + gold[i]);
      const ph = phOf(m);
      /* laning / gold drift */
      if(m < 15){ const f0 = Math.pow(m / 15, this.A), f1 = Math.pow((m + 1) / 15, this.A); for(let i = 0; i < 5; i++) farm[i] += laneEnd[i] * (f1 - f0); }
      else { let d = val.drift + val.per_v1_logit_per_min * z + FB.per_1k_lead * gd / 1000 + (m >= 20 ? FB.extra_per_1k_after_20 * gd / 1000 : 0);
        d += rng.normal(0, P.gold_noise_sd) * g0(cal, "gold_noise_k", 1); for(let i = 0; i < 5; i++) gold[i] += d * this.swLate[i]; }
      const bdir = (baronUntil[0] > t0 ? 1 : 0) - (baronUntil[1] > t0 ? 1 : 0), edir = (elderUntil[0] > t0 ? 1 : 0) - (elderUntil[1] > t0 ? 1 : 0);
      const monUp = ["dragon", "baron"].some(k => nxt[k] != null && nxt[k] <= t0) ? 1 : 0, buffUp = (bdir !== 0 || edir !== 0) ? 1 : 0;
      /* fights */
      const fc = P.fights;
      let lam = Math.exp(fc.intercept + this.ph[ph] + fc.per_1k_abs_lead * Math.min(Math.abs(gd) / 1000, 15) + fc.monster_up * monUp + fc.buff_up * buffUp
        + g0(fc, "pace_style", 0) * pace_s + g0(fc, "minutes_before_14", 0) * (Math.min(m, 14) - 14));
      const TYPED = cal.fight_model === "typed" && P.fight_typed;
      const ew = m < 5 ? 0 : m < 10 ? 1 : 2, ewTerm = c => (EKC && TYPED ? g0(c, "early 0-4", 0) * (m < 5) + g0(c, "early 5-9", 0) * (m >= 5 && m < 10) : 0);
      let FTc, feat, k2 = 0;
      if(TYPED){ FTc = P.fight_typed; const cc = (EKC && FTc.count_early) ? FTc.count_early.coef : FTc.count.coef;
        for(const e of killLog) if(t0 - 120 <= e[0] && e[0] < t0) k2++;
        const fprev = prevNf > 0 ? 1 : 0;
        feat = {per_1k_abs_lead: Math.min(Math.abs(gd) / 1000, 15), monster_up: monUp, buff_up: buffUp};
        lam = Math.exp(cc.intercept + g0(cc, "phase " + ph, 0) + Object.keys(feat).reduce((s, k) => s + cc[k] * feat[k], 0)
          + cc.pace_style * pace_s + cc.fight_last_minute * fprev + cc.log1p_kills_last_2min * Math.log1p(k2) + ewTerm(cc)); }
      if(TYPED && OPN){ const cc = OPN.count_early;   /* opening v2: the refitted count (every minute), one term for each of minutes 0-4 */
        lam = Math.exp(cc.intercept + g0(cc, "phase " + ph, 0) + Object.keys(feat).reduce((s, k) => s + cc[k] * feat[k], 0)
          + cc.pace_style * pace_s + cc.fight_last_minute * (prevNf > 0 ? 1 : 0) + cc.log1p_kills_last_2min * Math.log1p(k2)
          + (m < 5 ? cc["minute " + m] : m < 10 ? cc["early 5-9"] : 0)); }
      const nf = TYPED ? rng.poisson(lam) : this.count(rng, lam, "fights", m);
      prevNet = net; net = 0; const fought = nf > 0 ? 1 : 0; prevNf = nf;
      /* follow-up fights v1: after this minute's fights, each 10 s slice from the last one read draws a follow-up fight (at a uniform second in it) */
      let fuT = t0; const fuNext = () => { for(let t = Math.max(fuT, t0); t + FF.slice_s <= t0 + 60; t += FF.slice_s){ fuT = t + FF.slice_s;
          if(t < FF.from_s || winner != null || t - lastKill(t) < FF.gap_s) continue; const st = fuState(t); if(!st) continue;
          if(rng.random() < sig(fuX(t, st))) return t + rng.uniform(0, FF.slice_s); } return null; };
      for(let f = 0; ; f++){ let FUT = null; if(f >= nf){ if(!FF) break; FUT = fuNext(); if(FUT == null) break; }
        let sizes, pr, ftype = null; const fk = [0, 0];
        if(TYPED){ const TC = (EKC && FTc.type_early) ? FTc.type_early.coef : FTc.type.coef;
          const zt = [0, ...["skirmish", "teamfight"].map(t => { const tc = TC[t];
            return tc.intercept + g0(tc, "phase " + ph, 0) + Object.keys(feat).reduce((s, k) => s + tc[k] * feat[k], 0) + tc.log1p_kills_last_2min * Math.log1p(k2) + ewTerm(tc); })];
          const mx = Math.max(...zt), pt = norm(zt.map(v => Math.exp(v - mx)));
          ftype = rng.pick(["small", "skirmish", "teamfight"], pt);
          [sizes, pr] = table(EKC && m < 14 && FTc.size_table_early ? FTc.size_table_early[ftype][m < 5 ? "0-4" : m < 10 ? "5-9" : "10-13"] : FTc.size_table[ftype][FPH(m)]);
        } else [sizes, pr] = this.fsize[FPH(m)];
        const n = rng.pick(sizes, pr), ks = KC2 ? (FF ? FF.ks : KC2.ks) : KSC;
        /* v2: the same terms (refitted) plus players alive at each kill, so the fight-level part is kept as a log-odds and the alive step
           is added kill by kill; the same single noise draw as v51 */
        const lin = ks.intercept + ks.per_1k_gold_lead * gd / 1000 + ks.per_v1_logit * z + ks.baron * bdir + ks.elder * edir
          + g0(ks, "skirmish_style_early", 0) * skirm_d * (m < 15 ? 1 : 0) + rng.normal(0, cal.fight_eps), p = sig(lin);
        const tfr = FUT != null ? FUT : (OPN && m < 5 && OPN.start_q[m] ? t0 + quant(OPN.start_q[m], rng.random()) : t0 + rng.uniform(0, 55));
        if(FUT == null && fuCovered(tfr)) continue;   /* follow-up fights v1: that slice is the follow-up chance's */
        const tf = at(tfr, "kill", null), dead = [new Set(), new Set()], inv = [new Set(), new Set()], lanesIn = new Set();
        const diedIn = [new Set(), new Set()]; let sideA = -1;  /* v2: players killed in this fight; the side of its first kill */
        /* game memory: players still waiting to respawn can't be in this fight; kills in a fight come real kill gaps apart */
        if(MT) for(const s_ of [0, 1]) for(let i = 0; i < 5; i++) if(respawn[s_][i] > tf) dead[s_].add(i);
        /* follow-up fights v1: the fight's dead edge at its start (blue minus red alive), in each kill's side log-odds */
        const feT = FF ? (fe => fe === 0 ? 0 : Math.sign(fe) * FF.ks["fight_edge " + Math.abs(fe)])(clamp(dead[1].size - dead[0].size, -3, 3)) : 0;
        let kT = tf, lastKT = tf; const killT = j => !MT ? tf + 3 * j : j === 0 ? tf : (kT += quant(MT.kill_gap, rng.random()));
        let part = null;
        for(let j = 0; j < n; j++){
          const pk = KC2 ? sig(lin + feT + aliveStep((5 - dead[0].size) - (5 - dead[1].size))) : p;
          const s = rng.random() < pk ? 0 : 1, o = 1 - s;
          if(FPon){  /* fight players: drawn with the first kill (side A = that kill's side), then every kill among them */
            const FPd = this.FP, fpw = m < 5 ? 0 : m < 10 ? 1 : m < 15 ? 2 : m < 25 ? 3 : 4, nbf = n === 1 ? 0 : n === 2 ? 1 : 2;
            if(j === 0){
              if(KC2){ const nb2 = n === 1 ? 0 : n === 2 ? 1 : n <= 4 ? 2 : 3, ci = FPA ? pickAlive(FPd, KC2.probs[fpw * KC2.ng + nb2], s, o, dead) : rng.pick(FPd.idx, KC2.probs[fpw * KC2.ng + nb2]);
                part = {}; part[s] = FPd.subs[Math.floor(ci / 31)]; part[o] = FPd.subs[ci % 31]; sideA = s; }
              else { const ci = FPA ? pickAlive(FPd, FPd.probs[fpw * 3 + nbf], s, o, dead) : rng.pick(FPd.idx, FPd.probs[fpw * 3 + nbf]); part = {}; part[s] = FPd.subs[Math.floor(ci / 31)]; part[o] = FPd.subs[ci % 31]; } }
            const ck = part[s].filter(i => !dead[s].has(i)), cv = part[o].filter(i => !dead[o].has(i));
            if(!ck.length || !cv.length) continue;
            const wn_ = FPd.WN[fpw];
            const pickRole = (c_, tab, sg_) => { const u_ = c_.map(i => tab.role[wn_][ROLES[i]] + tab.lean_per_1k_before_15 * (m < 15 && eLead ? sg_ * eLead[i] / 1000 : 0));
              const mx = Math.max(...u_); return rng.pick(c_, norm(u_.map(x_ => Math.exp(x_ - mx)))); };
            const k = pickRole(ck, FPd.k, sd(s)), v = pickRole(cv, FPd.v, sd(o));
            dead[o].add(v); const fa = FPd.a;
            let ast;
            if(KC2){  /* v2: every player of the side in this fight other than the killer, alive or killed earlier in this fight */
              diedIn[o].add(v); const fb = KC2.a, sz = szOf(n);
              ast = part[s].filter(i => i !== k && (!dead[s].has(i) || diedIn[s].has(i)) && rng.random() < sig(fb["window " + wn_] + (i ? fb["role " + ROLES[i]] : 0)
                + fb.same_lane_as_killer * (LANEID[i] >= 0 && LANEID[i] === LANEID[k]) + fb.same_lane_as_victim * (LANEID[i] >= 0 && LANEID[i] === LANEID[v])
                + (sz ? fb["size " + SZN[sz]] : 0) + fb.side_B * (s !== sideA) + fb.died_earlier_in_fight * diedIn[s].has(i) + fb.already_in_a_kill * inv[s].has(i)));
            } else ast = ck.filter(i => i !== k && !dead[s].has(i) && rng.random() < sig(fa["window " + wn_] + (i ? fa["role " + ROLES[i]] : 0)
              + fa.same_lane_as_killer * (LANEID[i] >= 0 && LANEID[i] === LANEID[k]) + fa.same_lane_as_victim * (LANEID[i] >= 0 && LANEID[i] === LANEID[v])
              + fa.one_kill_fight * (nbf === 0) + fa.two_kill_fight * (nbf === 1) + fa.already_in_a_kill * inv[s].has(i)));
            inv[s].add(k); ast.forEach(i => inv[s].add(i));
            K[s][k]++; D[o][v]++; ast.forEach(i => A[s][i]++); if(!ast.length) SOLO[s][k]++;
            addGold(s, val.kill);
            if(LL && LL.ev && m < 15){ const g = sd(s), E = LL.ev; gold[k] += g * E.own_kill[k]; gold[v] -= g * E.own_death[v]; ast.forEach(i => { gold[i] += g * E.own_assist[i]; }); }
            net += sd(s); setd(first, "blood", s);
            const tk = at(killT(j), "kill", s, true); if(MT){ respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v], v]); lastKT = tk; } killLog.push([tk, s, k, v, ast]);
            fk[s]++; note(tk, s, "kill", `${ROLES[k]} kills ${ROLES[v]}` + (ast.length ? "" : " (solo)"), {k, v, ast, f: fid});
            continue;
          }
          const aliveV = [0, 1, 2, 3, 4].filter(i => !dead[o].has(i));
          if(!aliveV.length) continue;
          if(MT && [0, 1, 2, 3, 4].every(i => dead[s].has(i))) continue;  /* game memory: a side with nobody alive can't kill */
          if(EK && m < 15){  /* lane-aware early kills (13 Nov): killer and victim drawn as a pair, then assists (research/sim4/s4_earlykills.py) */
            let aliveK = [0, 1, 2, 3, 4].filter(i => !dead[s].has(i)); if(!aliveK.length) aliveK = [0, 1, 2, 3, 4];
            const pairs = [], u = [];
            for(const k of aliveK) for(const v of aliveV){ const pn = ROLES[k] + ">" + ROLES[v];
              let x_ = EKP.pair[pn] + EKP.window[EWN[ew]][pn] + EKP.lean_killer_per_1k * (eLead ? sd(s) * eLead[k] / 1000 : 0) + EKP.lean_victim_per_1k * (eLead ? sd(o) * eLead[v] / 1000 : 0);
              if(j > 0) x_ += EKP.follow_killer_in_fight * inv[s].has(k) + EKP.follow_victim_in_fight * inv[o].has(v)
                + EKP.follow_killer_lane_in_fight * (LANEID[k] >= 0 && lanesIn.has(LANEID[k])) + EKP.follow_victim_lane_in_fight * (LANEID[v] >= 0 && lanesIn.has(LANEID[v]));
              pairs.push([k, v]); u.push(x_); }
            const mx = Math.max(...u), [k, v] = rng.pick(pairs, norm(u.map(x_ => Math.exp(x_ - mx))));
            dead[o].add(v);
            const ast = (EKM === "pairs_flat" || EKM === "on_flat") ? aliveK.filter(i => i !== k && !dead[s].has(i) && rng.random() < this.ap[i]) : aliveK.filter(i => i !== k && !dead[s].has(i) && rng.random() < sig(EKA["window " + EWN[ew]] + (i ? EKA["role " + ROLES[i]] : 0)
              + EKA.same_lane_as_killer * (LANEID[i] >= 0 && LANEID[i] === LANEID[k]) + EKA.same_lane_as_victim * (LANEID[i] >= 0 && LANEID[i] === LANEID[v]) + EKA.already_in_fight * (j > 0 && inv[s].has(i))));
            K[s][k]++; D[o][v]++; ast.forEach(i => A[s][i]++); if(!ast.length) SOLO[s][k]++;
            addGold(s, val.kill);
            if(LL && LL.ev){ const g = sd(s), E = LL.ev; gold[k] += g * E.own_kill[k]; gold[v] -= g * E.own_death[v]; ast.forEach(i => { gold[i] += g * E.own_assist[i]; }); }
            inv[s].add(k); ast.forEach(i => inv[s].add(i)); inv[o].add(v); [k, v, ...ast].forEach(i => { if(LANEID[i] >= 0) lanesIn.add(LANEID[i]); });
            net += sd(s); setd(first, "blood", s);
            const tk = at(killT(j), "kill", s, true); if(MT){ respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v], v]); lastKT = tk; } killLog.push([tk, s, k, v, ast]);
            fk[s]++; note(tk, s, "kill", `${ROLES[k]} kills ${ROLES[v]}` + (ast.length ? "" : " (solo)"), {k, v, ast, f: fid});
            continue;
          }
          const earlyLL = LL && m < 15;
          const wv = earlyLL ? norm(aliveV.map(i => Math.exp(LL.av[i] + LL.bv * sd(o) * lean[i] / 1000))) : norm(aliveV.map(i => this.dw[i]));
          const v = rng.pick(aliveV, wv); dead[o].add(v);
          let aliveK = [0, 1, 2, 3, 4].filter(i => !dead[s].has(i)); if(!aliveK.length) aliveK = [0, 1, 2, 3, 4];
          const wk = earlyLL ? norm(aliveK.map(i => Math.exp(LL.ak[i] + LL.bk * sd(s) * lean[i] / 1000))) : norm(aliveK.map(i => this.kw[i]));
          const k = rng.pick(aliveK, wk);
          const ast = [0, 1, 2, 3, 4].filter(i => i !== k && !dead[s].has(i) && rng.random() < this.ap[i]);
          K[s][k]++; D[o][v]++; ast.forEach(i => A[s][i]++); if(!ast.length) SOLO[s][k]++;
          addGold(s, val.kill);
          if(earlyLL && LL.ev){ const g = sd(s), E = LL.ev; gold[k] += g * E.own_kill[k]; gold[v] -= g * E.own_death[v]; ast.forEach(i => { gold[i] += g * E.own_assist[i]; }); }
          net += sd(s); setd(first, "blood", s);
          const tk = at(killT(j), "kill", s, true); if(MT){ respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v], v]); lastKT = tk; } killLog.push([tk, s, k, v]);
          fk[s]++; note(tk, s, "kill", `${ROLES[k]} kills ${ROLES[v]}` + (ast.length ? "" : " (solo)"), {k, v, ast, f: fid});
        }
        /* the fight's record for the play-by-play (13 Nov; no random draws): kills each side, the fight type drawn, gold lead going in */
        if(log && (fk[0] || fk[1])) fights.push({t: Math.floor(tf), f: fid, b: fk[0], r: fk[1], type: ftype, gd});
        if(MT && fk[0] !== fk[1]) lastFight = {w: fk[0] > fk[1] ? 0 : 1, t: lastKT, t0: tf};
        fid++;
        if(FW && fk[0] !== fk[1]){ if(!(PUSH && pushRun(lastFight.w, tf, lastKT))) fwRun(lastFight.w, tf, lastKT); if(winner != null) break; }   /* Nexus push v1, else fight window v1 */
      }
      if(winner != null) break;   /* fight window v1: the Nexus fell in a window (never set here when it is off) */
      /* monsters */
      const taker = (kind, feats) => { const c = TAKC[kind] || TAKC.dragon; let xb = c.blue_side + c.per_v1_logit * z;
        for(const f in feats) xb += g0(c, f + "_per_1k", 0) * feats[f] / 1000; return rng.random() < sig(xb) ? 0 : 1; };
      const firstDrag = !dragSeq.length && !elderMode;
      const fwSkip = FW && winAny.has(m);   /* fight window v1: a minute a window covers has no per-minute monster draw */
      const takeChance = kind => { const c = (FWO ? FWO.monsters[kind] : FW && FW.monsters[kind]) || P.monsters[kind], since = Math.max(0, Math.floor((t0 - nxt[kind !== "elder" ? kind : "dragon"]) / 60));
        return sig(c.intercept + c.spawn_minute * (since === 0) + c["1_min_after"] * (since === 1) + c["4+_min_after"] * (since >= 4)
          + c.per_1k_abs_lead * Math.min(Math.abs(gd) / 1000, 15) + c.fight_this_minute * fought
          + g0(c, "first_dragon", 0) * (kind === "dragon" && firstDrag ? 1 : 0) + g0(c, "objectives_style_sum", 0) * obj_s); };
      const lanef = {gd, jng: roleLead[1], mid: roleLead[2], top: roleLead[0], bot2: roleLead[3] + roleLead[4], net60k: net * 1000, objk: obj_d * 1000, first1k: 1000 * (firstDrag ? 1 : 0)};
      const pickF = ks_ => { const o = {}; ks_.forEach(k => { o[k] = lanef[k]; }); return o; };
      if(!fwSkip && nxt.dragon != null && nxt.dragon < t0 + 60){
        const kind = elderMode ? "elder" : "dragon";
        if(rng.random() < takeChance(P.monsters[kind] ? kind : "dragon")){
          const feats = pickF(kind === "dragon" ? ["gd", "jng", "bot2", "mid", "net60k", "objk", "first1k"] : ["gd", "net60k", "objk"]);
          let s;
          if(FDT && kind === "dragon" && firstDrag){ const xb_ = FDT.blue_side + FDT.per_v1_logit * z + ["gd", "jng", "bot2", "mid", "top", "net60k", "objk"].reduce((a_, f_) => a_ + g0(FDT, f_ + "_per_1k", 0) * lanef[f_] / 1000, 0);
            s = rng.random() < sig(xb_) ? 0 : 1; }
          else s = taker(P.taker[kind] ? kind : "dragon", feats);
          const tt = at(Math.max(t0, nxt.dragon) + rng.uniform(0, 50), "monster", s);
          if(TR && allDeadAt(s, tt)){}   /* take rules v1: nobody alive to take it */
          else if(kind === "elder"){ elderN[s]++; elderUntil[s] = tt + ELDER_BUFF; nxt.dragon = tt + 360; setd(first, "elder", s); note(tt, s, "elder", "Elder Dragon"); }
          else {
            let ty;
            if(dragSeq.length < 2){ const opts = this.dtypes.map((t, i) => i).filter(i => !dragSeq.includes(this.dtypes[i])); ty = this.dtypes[rng.pick(opts, norm(opts.map(i => this.dprob[i])))]; }
            else { if(soulType == null){ soulType = this.dtypes[RIFT ? (ro => rng.pick(ro, norm(ro.map(i => this.dprob[i]))))(this.dtypes.map((t, i) => i).filter(i => !dragSeq.includes(this.dtypes[i]))) : rng.pick(this.dtypes.map((t, i) => i), this.dprob)]; } ty = soulType; }
            dragSeq.push(ty); drag[s].push(ty); addGold(s, val.dragon_n);
            setd(first, "dragon", s); setd(ftime, "dragon", tt); note(tt, s, "dragon", `${ty} dragon`);
            if(drag[s].length >= 4 && !elderMode){ soul[s] = ty; elderMode = true; note(tt, s, "soul", `${ty} soul`); }
            nxt.dragon = tt + (elderMode ? 360 : 300);
          }
        }
      }
      for(const kind of ["grub", "herald"]){
        if(!fwSkip && !takenOnce[kind] && nxt[kind] < t0 + 60 && P.monsters[kind] && rng.random() < takeChance(kind)){
          const s = taker(kind, pickF(["gd", "jng", "top", "mid", "net60k", "objk"]));
          const tt = at(Math.max(t0, nxt[kind]) + rng.uniform(0, 50), "monster", s);
          if(TR && allDeadAt(s, tt)) continue;   /* take rules v1: nobody alive to take it */
          takenOnce[kind] = true;
          if(kind === "grub"){ const nOwn = rng.random() < P.grubs_split.one_team_all ? 3 : 2;
            grubs[s] += nOwn; grubs[1 - s] += 3 - nOwn; setd(first, "grub", s); addGold(s, val.grub * nOwn); addGold(1 - s, val.grub * (3 - nOwn)); note(tt, s, "grubs", `${nOwn} void grubs`); }
          else { heralds[s]++; heraldT[s] = tt; setd(first, "herald", s); addGold(s, val.herald); note(tt, s, "herald", "Rift Herald"); }
        }
      }
      if(!fwSkip && nxt.baron != null && nxt.baron < t0 + 60 && rng.random() < takeChance("baron")){
        const s = taker("baron", pickF(["gd", "net60k", "objk"])), tt = at(Math.max(t0, nxt.baron) + rng.uniform(0, 50), "monster", s);
        if(!(TR && allDeadAt(s, tt))){   /* take rules v1: nobody alive to take it */
        barons[s]++; baronUntil[s] = tt + BARON_BUFF; nxt.baron = tt + 360; addGold(s, val.baron);
        setd(first, "baron", s); setd(ftime, "baron", tt); note(tt, s, "baron", "Baron Nashor"); }
      }
      /* towers: segments lane by lane, then base */
      const sc = SEGC, segPh = g0(cal, "seg_phase", "own") === "own" ? (k => g0(sc, "phase " + k, 0)) : (k => this.segPh[k]);
      for(const s of [0, 1]){
        const sg = sd(s);
        /* game memory: after a won fight (in the last minute) the winner's structures run from the fight, real gaps apart */
        const fromFight = MT && lastFight && lastFight.w === s && lastFight.t >= t0 - 60;
        let pt = MT ? (fromFight ? lastFight.t0 : null) : 0;
        /* push_chain v2: the push's first structure from the fight's last kill (real offsets, research/memory/m14_push_timing.py; one table
           for pushes that start in the base (T3 tower or base structure), one for pushes that start with an outer tower), later
           ones real gaps after the push's previous structure, carried across minutes; the Nexus a real gap after the push's previous structure */
        let pcFirst = false; const t3a = [];
        if(PC && fromFight){ if(lastFight.pt != null) pt = lastFight.pt; else { pt = null; pcFirst = true; } }
        const pcNext = (gq, base) => { if(pcFirst){ pcFirst = false; pt = Math.max(lastFight.t0, lastFight.t + quant((base ? PC.first_base_q : PC.first_outer_q) || PC.first_q, rng.random())); }   /* real pushes are counted from the fight's start */ else pt += quant(gq, rng.random()); lastFight.pt = pt; return pt; };
        for(let li = 0; li < 3; li++){
          const L = LANES[li]; if(seg[s][li] >= 15) continue;
          const tier = Math.floor(seg[s][li] / 5);
          const xb = sc.intercept + segPh(ph) + sc["tier T2"] * (tier === 1) + sc["tier T3"] * (tier === 2)
            + sc.mid * (L === "MID") + sc.bot * (L === "BOT") + sc.per_1k_lane_lead * clamp(laneLead(s, L) / 1000, -8, 8)
            + sc.per_1k_team_lead * clamp(sg * gd / 1000, -15, 15) + sc.per_v1_logit * sg * z
            + sc.baron * (baronUntil[s] > t0) + sc.elder * (elderUntil[s] > t0)
            + sc.herald_last_3min * (t0 - heraldT[s] < 180) + sc.own_grubs * grubs[s] + g0(sc, "siege_style", 0) * sg * siege_d + g0(sc, "siege_style_sum", 0) * siege_s
            + g0(sc, "net_kills_this_minute", 0) * clamp(sg * net, -5, 5)
            + g0(sc, "T2 x mid", 0) * (tier === 1 && L === "MID") + g0(sc, "T2 x bot", 0) * (tier === 1 && L === "BOT")
            + g0(sc, "T3 x mid", 0) * (tier === 2 && L === "MID") + g0(sc, "T3 x bot", 0) * (tier === 2 && L === "BOT")
            + g0(sc, "T1 early x mid", 0) * (tier === 0 && m < 14 && L === "MID") + g0(sc, "T1 early x bot", 0) * (tier === 0 && m < 14 && L === "BOT") + g0(sc, "tower_segments_down", 0) * (seg[s][li] % 5)
            + (tier ? g0(sc, `T${tier + 1} x phase ${ph}`, 0) : 0) + g0(sc, "minutes_before_14", 0) * (Math.min(m, 14) - 14)
            + g0(sc, "lane_segments_last_minute", 0) * Math.min(5, prevseg[s][li]) + g0(sc, "T3_x_baron", 0) * (tier === 2) * (baronUntil[s] > t0)
            + g0(sc, "net_kills_last_minute", 0) * clamp(sg * prevNet, -5, 5) + g0(sc, "clear_fight_win", 0) * (sg * net >= cutS || sg * prevNet >= cutS);
          let n = 0;
          if(SPC != null){ if(rng.random() < sig(xb)){ const [sz, pz] = this.spush[tier === 0 && m < 14 ? "0_early" : String(tier)]; n = rng.pick(sz, pz); } }
          else n = this.count(rng, Math.exp(xb), "segments", m);
          n = Math.min(n, 15 - seg[s][li]); prevseg[s][li] = n;
          const TWT = t3 => (PC && fromFight) ? at(pcNext(MT.struct_gap, t3), "structure", s, true) : (MT && pt != null) ? at(pt += quant(MT.struct_gap, rng.random()), "structure", s, true) : at(t0 + rng.uniform(0, 59), "structure", s);
          for(let q = 0; q < n; q++){
            let twtP = null;   /* take rules v1: the tower's second first (the same draw, earlier in the loop: no random draw in between), nobody alive -> no tower */
            if(TR && (seg[s][li] + 1) % 5 === 0){ twtP = TWT(seg[s][li] + 1 === 15); if(allDeadAt(s, twtP)) break; }
            seg[s][li]++;
            addGold(s, m < 14 ? val.plate_early : val.plate);
            if(LL && LL.ev){
              if(LL.ev.own_lane_plate){ if(m < 15){ const own = [...LANE_ROLES[L], 1]; for(let i = 0; i < 5; i++) gold[i] += sg * (own.includes(i) ? LL.ev.own_lane_plate[i] : LL.ev.other_lane_plate[i]); } }
              else if(m < 14){ for(let i = 0; i < 5; i++) gold[i] += sg * LL.ev.team_plate[i]; }
            }
            if(seg[s][li] % 5 === 0){ towers[s]++; addGold(s, val.tower); setd(first, "tower", s); const twt = twtP != null ? twtP : TWT(seg[s][li] === 15); setd(ftime, "tower", EO ? twt : t0 + 30); setd(firstLane, "tower", L);
              note(twt, s, "tower", `T${seg[s][li] / 5} ${L}`);
              if(seg[s][li] === 15){ t3T[s][li] = twt; t3a.push(twt); } }
          }
        }
        if(FWO){   /* structure rules v1, part 3: a T3 outside this side's windows and chains starts an outside chain (earliest first) */
          for(const ta3 of t3a.sort((a, b) => a - b)){ if(!inSpan(s, ta3)) fwRun(s, ta3, ta3, 1, 1); if(winner != null) break; }
          if(winner != null) break; }
        if(MT) nxDown[s] = nxDown[s].filter(x => { if(x + NEXUS_TURRET_BACK <= t0){ nxTowers[s]++; return false; } return true; });  /* nexus turrets respawn */
        const opn = [0, 1, 2].filter(li => seg[s][li] >= 15);
        opn.forEach(li => { if(openT[s][li] == null) openT[s][li] = t0; });
        if(!opn.length) continue;
        if(FW && winM[s].has(m)) continue;   /* fight window v1: the winners' minutes a window covers have no per-minute base push */
        let down = [0, 1, 2].filter(li => inhibBack[s][li] > t0);
        const bc = FWO ? FWO.base_push.coef : FW ? FW.base_push.coef : PUSHC;   /* structure rules v1: refitted without outside-chain minutes too */
        if(FW) cutB = (FWO || FW).base_push.clear_fight_cutoff || 99;
        const xb = bc.intercept + bc["from 25"] * (m >= 25) + bc["from 35"] * (m >= 35) + bc.per_1k_lead * clamp(sg * gd / 1000, -15, 15)
          + bc.per_v1_logit * sg * z + bc.baron * (baronUntil[s] > t0) + bc.elder * (elderUntil[s] > t0)
          + bc.enemy_inhibs_down * down.length + bc.open_lanes * opn.length + g0(bc, "siege_style", 0) * sg * siege_d + g0(bc, "siege_style_sum", 0) * siege_s
          + g0(bc, "lane_just_opened", 0) * opn.some(li => openT[s][li] >= t0 - 60)
          + g0(bc, "base_take_last_minute", 0) * (lastBase[s] >= t0 - 60)
          + g0(bc, "net_kills_this_minute", 0) * clamp(sg * net, -5, 5)
          + g0(bc, "net_kills_last_minute", 0) * clamp(sg * prevNet, -5, 5) + g0(bc, "clear_fight_win", 0) * (sg * net >= cutB || sg * prevNet >= cutB)
          + (g0(bc, "net_kills_this_minute_x_time", 0) * clamp(sg * net, -5, 5) + g0(bc, "net_kills_last_minute_x_time", 0) * clamp(sg * prevNet, -5, 5)) * (m - 25) / 10;
        const [sz, prz] = this.push[down.length ? "inhib_down" : "no_inhib_down"];
        const npush = rng.random() < sig(xb) ? rng.pick(sz, prz) : 0;
        if(npush) lastBase[s] = t0;
        /* game memory: a base push starts with the won fight (real bases fall while it is still going), else at a random second; base
           structures come real base gaps apart, and a step draws its time only when it takes something */
        if(MT && pt == null && !pcFirst) pt = t0 + rng.uniform(0, 59);
        for(let q = 0; q < npush && SR; q++){   /* structure rules v1: the take time first, then the state at that second */
          const TT = () => (PC && fromFight) ? at(pcNext(MT.base_gap, true), "structure", s, true) : at(pt += quant(MT.base_gap, rng.random()), "structure", s, fromFight);
          const tt = TT(), dn = [0, 1, 2].filter(li => inhibDown(s, li, tt)), upI = opn.filter(li => inhibBack[s][li] <= tt && t3T[s][li] <= tt);
          if(TR && allDeadAt(s, tt)) break;   /* take rules v1: nobody alive to push */
          if(dn.length && (!upI.length || rng.random() < P.nexus_tier_share)){
            if(nxLeft(s, tt) > 0){ nxTowers[s]--; towers[s]++; addGold(s, val.tower); nxDown[s].push(tt); nxHist[s].push(tt); note(tt, s, "tower", "nexus tower");
              if(FWO && !inSpan(s, tt)){ fwRun(s, tt, tt, 1, 1); break; }   /* part 3: the outside model runs the rest of the push */
              continue; }
            /* the Nexus: only after a won fight, before the losers are all back (as v55), and only while an inhibitor is down and no
               nexus tower stands at the second it falls */
            const o_ = 1 - s, back = Math.max(...respawn[o_]);
            if(!lastFight || lastFight.w !== s || back <= Math.max(t0, lastFight.t)) break;
            let gapN = (PC && lastFight.pt != null) ? lastFight.pt + quant(PC.nexus_prev_q, rng.random()) : lastFight.t + quant(MT.nexus_gap, rng.random());
            if(!EG) gapN = Math.max(gapN, EO && cur > 0 ? cur + 1 : 0);
            else if(cur > 0 && gapN <= cur) gapN = gapAfter("structure", s);
            if(gapN >= back || nxStanding(s, gapN) > 0 || ![0, 1, 2].some(li => inhibDown(s, li, gapN))) break;
            const tn = at(gapN, "structure", s, true);
            winner = s; tEnd = tn; note(tn, s, "nexus", "Nexus"); break; }
          else if(upI.length){ const li = rng.pickUniform(upI); inhibBack[s][li] = tt + INHIB_BACK; inhibFall[s][li] = tt; inhibs[s]++; addGold(s, val.inhib); note(tt, s, "inhib", `inhibitor ${LANES[li]}`);
            if(FWO && !inSpan(s, tt)){ fwRun(s, tt, tt, 1, 1); break; } }   /* part 3: the outside model runs the rest of the push */
          else break;   /* nothing standing that can be hit at that second: the push stops */
        }
        for(let q = 0; q < npush && !SR; q++){
          down = [0, 1, 2].filter(li => inhibBack[s][li] > t0);
          const upInh = opn.filter(li => inhibBack[s][li] <= t0), ttE = MT ? null : at(t0 + rng.uniform(0, 59), "structure", s);
          const TT = () => (PC && fromFight) ? at(pcNext(MT.base_gap, true), "structure", s, true) : MT ? at(pt += quant(MT.base_gap, rng.random()), "structure", s, fromFight) : ttE;
          if(down.length && (!upInh.length || rng.random() < P.nexus_tier_share)){
            if(nxTowers[s] > 0){ const tt = TT(); nxTowers[s]--; towers[s]++; addGold(s, val.tower); if(MT) nxDown[s].push(tt); note(tt, s, "tower", "nexus tower"); }
            else if(MT){  /* game memory: the Nexus falls only after a won fight, before the losers are all back (real: never 60 s+ after the last kill) */
              const o_ = 1 - s, back = Math.max(...respawn[o_]);
              if(!lastFight || lastFight.w !== s || back <= Math.max(t0, lastFight.t)) break;
              let gapN = (PC && lastFight.pt != null) ? lastFight.pt + quant(PC.nexus_prev_q, rng.random()) : lastFight.t + quant(MT.nexus_gap, rng.random());
              if(!EG) gapN = Math.max(gapN, EO && cur > 0 ? cur + 1 : 0);
              else if(cur > 0 && gapN <= cur) gapN = gapAfter("structure", s);   /* event_gap v2: a real gap after the last event placed */
              if(gapN >= back) break;   /* the losers are back (counting from the events already placed) before the Nexus could fall */
              const tn = at(gapN, "structure", s, true);
              winner = s; tEnd = tn; note(tn, s, "nexus", "Nexus"); break; }
            else { const tt = TT(); winner = s; tEnd = tt; note(tt, s, "nexus", "Nexus"); break; }
          } else if(upInh.length){ const tt = TT(), li = rng.pickUniform(upInh); inhibBack[s][li] = tt + INHIB_BACK; inhibFall[s][li] = tt; inhibs[s]++; addGold(s, val.inhib); note(tt, s, "inhib", `inhibitor ${LANES[li]}`); }
        }
        if(winner != null) break;
      }
      if(winner != null) break;
    }
    let capped = false;
    if(EG && log) steps.sort((a, b) => a.t - b.t);   /* event_gap v2: anchored structures can fall during a fight; the play-by-play in time order (stable) */
    if(winner == null){ winner = gd >= 0 ? 0 : 1; tEnd = 60 * cal.max_min; capped = true; }
    const sec = Math.floor(tEnd), mins = sec / 60, tk = [K[0].reduce((a, b) => a + b, 0), K[1].reduce((a, b) => a + b, 0)];
    const ps = {};
    [0, 1].forEach(s => { const side = ["blue", "red"][s], sg = sd(s); ps[side] = {};
      const kp = ROLES.map((r, i) => (K[s][i] + A[s][i]) / Math.max(1, tk[s]));
      const dm = norm(ROLES.map((r, i) => { const b = P.box[r]; return Math.max(0.02, b.dmg_mean + b.dmg_per_kp * (kp[i] - b.kp_mean) + rng.normal(0, b.dmg_sd_resid)); }));
      const r15 = kd.roles15 || farm.map((f, i) => f + gold[i]);
      ROLES.forEach((r, i) => { const b = P.box[r];
        ps[side][r] = {k: K[s][i], d: D[s][i], a: A[s][i], kp: Math.round(kp[i] * 1000) / 1000, dmgS: Math.round(dm[i] * 1000) / 1000,
          csd: Math.round(sg * b.cs_per_1k_gold_15 * r15[i] / 1000), vis: Math.floor(Math.max(0, VIS ? rng.normal(VIS[r][s === winner ? "won" : "lost"].mean, VIS[r][s === winner ? "won" : "lost"].sd) : rng.normal(b.vspm_mean, b.vspm_sd)) * mins), solo: SOLO[s][i]}; }); });
    const nan5 = [NaN, NaN, NaN, NaN, NaN];
    return {winner: ["blue", "red"][winner], sec, kills: tk, ps, dr: drag, soul, elders: elderN, ba: barons, grubs, heralds, towers, inhibs,
      first: Object.fromEntries(Object.entries(first).map(([k, v]) => [k, ["blue", "red"][v]])), first_t: Object.fromEntries(Object.entries(ftime).map(([k, v]) => [k, Math.floor(v)])),
      roles5: kd.roles5 || nan5, g15: gdAt[15] != null ? gdAt[15] : NaN, gd: gdAt, roles15: kd.roles15 || nan5, roles10: kd.roles10 || nan5,
      kd15: kd.kd15 || ROLES.map((r, i) => (K[0][i] - D[0][i]) - (K[1][i] - D[1][i])), first_tower_lane: firstLane.tower || "",
      capped, ...(log ? {DI, PL: pushLog} : {}), steps: log ? steps.sort((a, b) => a.t - b.t) : [], fights, ...(FW && log ? {windows} : {})};
  }
}
/* ---- app bridge (sim session 4, 13 Nov): the sim's inputs from js/sim-tables.js, as research/sim4/s4_tables.py builds them ----
   ids are the app's team ids (e.g. "GEN"); champs = {top, jng, mid, bot, sup} champion names. Lookups missing from the tables count 0
   (as in the fit: a champion or pair never seen adds nothing). */
const lg1 = n => Math.log1p(n || 0);
/* v1, who wins before the draft (research/local/sim1/v1_all/v1_league_fresh.py): team part, plus each player's skill estimates with the
   league shift for the home league, blue minus red */
function v1z(T, blueId, redId){
  const V = T.v1, tb = V.teams[blueId] || {team: 0, league: 0, home: ""}, tr = V.teams[redId] || {team: 0, league: 0, home: ""};
  const team = (tb.team + tb.league - tr.team - tr.league + V.blue) / V.temp * V.w.team_part;
  let players = 0;
  [[blueId, tb, 1], [redId, tr, -1]].forEach(([id, t, sg]) => { const Lh = V.league_strength[t.home] || 0;
    ROLES.forEach(r => { const p = T.players[id + "|" + r]; if(!p) return;
      T.main_skills[r].forEach(f => { const e = p.skills[f]; if(e != null) players += sg * (V.w[r + "_" + f] || 0) * (e + V.league_shift[r] * Lh); }); }); });
  return {z: team + players, team, players};
}
function sideFeats(T, id, champs){
  const f = {}, st = {siege: 0, objectives: 0, skirmish: 0, pace: 0}, SK = {siege: "sieg", objectives: "obje", skirmish: "skir", pace: "pace"};
  ROLES.forEach(r => { const c = champs[r], cr = (T.champs[c] || {})[r] || {}, p = T.players[id + "|" + r];
    f["comfort_" + r] = lg1(((T.comfort[id + "|" + r]) || {})[c]); f["strength_" + r] = cr.str || 0;
    f["cgold_" + r] = cr.cgold || 0; f["ckd_" + r] = cr.ckd || 0; f["skill_" + r] = p && p.lane_skill != null ? p.lane_skill : null;
    for(const k in st) st[k] += cr[SK[k]] || 0; });
  f.together = lg1(T.together[id]); f.synergy = T.synergy[champs.bot + "|" + champs.sup] || 0;
  return {f, st};
}
/* x for Sim.run, plus what the result screen shows "on paper" (each role's expected gold lead at 15, blue minus red) */
function inputs(T, blueId, redId, champsB, champsR){
  const V = v1z(T, blueId, redId), B = sideFeats(T, blueId, champsB), R = sideFeats(T, redId, champsR), LLF = T.P.lane_level;
  ROLES.forEach(r => { if(B.f["skill_" + r] == null || R.f["skill_" + r] == null){ B.f["skill_" + r] = 0; R.f["skill_" + r] = 0; } });
  const m0 = [], e0 = [], exp15 = [];
  ROLES.forEach(r => { const cs = LLF.inputs[r], c = LLF.coef[r], cp = LLF.coef_pregame[r];
    m0.push(cs.reduce((s, k) => s + c[k] * (B.f[k] - R.f[k]), c.const)); e0.push(cs.reduce((s, k) => s + cp[k] * (B.f[k] - R.f[k]), cp.const));
    exp15.push(m0[m0.length - 1] + c.z * V.z); });
  const sb = B.st, sr = R.st;
  return {x: {z: V.z, ll_m0: m0, ll_e0: e0, siege_d: sb.siege - sr.siege, obj_d: sb.objectives - sr.objectives, skirm_d: sb.skirmish - sr.skirmish,
    pace_s: sb.pace + sr.pace, siege_s: sb.siege + sr.siege, obj_s: sb.objectives + sr.objectives}, v1: V, exp15, featB: B.f, featR: R.f};
}
/* Player of the Game, version C (research/sim4/s4_pog.py; Luke 6 Nov): each player's score from the box score plus the fitted role term
   (the award model's full score). Rating, one scale for every role (Luke 14 Nov: supports rated too high): that full score's percentile
   among all real major-league player-games (2026, before the tables' cutoff), / 10. The reference has the same number of games in each
   role, so the all-role percentile is the average of the within-role percentiles of (full score - that role's term).
   The award goes to the winner with the highest full score (research/sim4/pog_options_test.py: right 52% on held-out award games v 41%
   for a draw); pogChances still gives each winner's fitted chance for display.
   st = {k, d, a, kp, dmgS, csd, vpm} */
const POG_X = {kills: "k", deaths: "d", assists: "a", kp: "kp", damageshare: "dmgS", csd15: "csd", vspm: "vpm"};
function pogScore(T, st){ const G = T.pog; let s = 0; for(const c in POG_X) s += G.w[c] * (st[POG_X[c]] - G.mean[c]) / G.sd[c]; return s; }
function pctIn(q, s){
  if(s <= q[0]) return 0; if(s >= q[q.length - 1]) return 100;
  let i = 0; while(q[i + 1] < s) i++;
  const lo = q[i], hi = q[i + 1]; return i + (hi > lo ? (s - lo) / (hi - lo) : 0.5);
}
function pogRating(T, role, st){
  const w = T.pog.w, u = pogScore(T, st) + (w["r_" + role] || 0);
  return ROLES.reduce((a, r) => a + pctIn(T.pog.pct[r], u - (w["r_" + r] || 0)), 0) / ROLES.length / 10;
}
function pogChances(T, stats){  /* stats[role] for the winning side → {role: chance} */
  const u = ROLES.map(r => pogScore(T, stats[r]) + (T.pog.w["r_" + r] || 0)), mx = Math.max(...u), e = u.map(x => Math.exp(x - mx)), s = e.reduce((a, b) => a + b, 0);
  const o = {}; ROLES.forEach((r, i) => { o[r] = e[i] / s; }); return o;
}
window.SIM_ENGINE = {Sim, RNG, ROLES, v1z, inputs, pogScore, pogRating, pogChances};
})();
