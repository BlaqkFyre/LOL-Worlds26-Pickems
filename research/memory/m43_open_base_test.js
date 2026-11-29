/* Finishing games once the base is open: engine-copy test (29 Nov 2026 AEST; plan research/memory/open-base-plan.md; Luke: "fit and test
   together"; "Kill participation, disparity also a thing in other games"). An engine copy in page memory only (js/sim-engine.js is not
   changed) with m42's app block (research/model/memory/m42_open_base_fit.json), two settings:
     cal.open_window ("v1" / "off"), A: windows after a won fight that starts with 0-1 structures left use today's window model plus m42's
       fitted shift (stage 1 and stage 2); outside chains and every other window unchanged.
     cal.open_fights ("v1" / "off"), B: the follow-up draw also reads slices with nobody more dead and a lane open for the better-placed
       side (3 / 2 / 0-1 left), with m42's open-base hazard; today's fights in those slices are dropped (they belong to the hazard), as for
       v57's follow-ups.
   Versions, 72 Worlds drafts x SEEDS (window.M43_SEEDS, default 50; seeds as m22 / m27 / m28): v57 (both off; must equal the app engine),
   A, B, A + B. Measures: m30's (length, base takes, open lanes, rule breaks), m38's fight starts by dead edge and base state (slices after
   the minute the winner was set are dropped: the engine draws nothing there) and Nexus share of open-base won fights, and kill shape:
   kill margin, loser kills, one-sided games, the winner's share of kills, kill participation by role (winners and losers), against the
   72 real Worlds games (WORLDS_LIVE). Results copied to research/model/memory/m43_open_base_test.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m43=" + Date.now())).text();
  const M42 = await (await fetch("research/model/memory/m42_open_base_fit.json?m43=" + Date.now())).json();
  window.M43_A = M42["app block"].window_open; window.M43_B = M42["app block"].hazard_open;
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = []; let WM = null;");
  rep("winner = s; tEnd = ", "WM = WM == null ? m : WM; winner = s; tEnd = ", 4);
  rep("const FWO = (SR && FW && FW.outside) ? FW.outside : null;", `const FWO = (SR && FW && FW.outside) ? FW.outside : null;
    const WOa = (FW && g0(cal, "open_window", "v1") === "v1" && window.M43_A) ? window.M43_A : null;
    const WO = WOa ? {left_max: WOa.left_max, S1: Object.fromEntries(Object.keys(FW.stage1).map(k => [k, FW.stage1[k] + (WOa.stage1_shift[k] || 0)])),
      S2: Object.fromEntries(Object.keys(FW.stage2).map(o => [o, Object.fromEntries(Object.keys(FW.stage2[o]).map(k => [k, FW.stage2[o][k] + ((WOa.stage2_shift[o] || {})[k] || 0)]))]))} : null;`);
  rep("const o = 1 - w, sg = sd(w), S1 = FW.stage1, S2 = FW.stage2,", "const OPEN = !!WO && !outside && (fwAvail(w, tf)[1] ?? 9) <= WO.left_max, o = 1 - w, sg = sd(w), S1 = OPEN ? WO.S1 : FW.stage1, S2 = OPEN ? WO.S2 : FW.stage2,");
  rep("const fuState = t => { const db = deadAt(0, t).length, dr = deadAt(1, t).length, e = Math.abs(db - dr); if(!e) return null;",
      `const HO = (g0(cal, "open_fights", "v1") === "v1" && window.M43_B) ? window.M43_B : null;
    const fuState = t => { const db = deadAt(0, t).length, dr = deadAt(1, t).length, e = Math.abs(db - dr);
      if(!e){ if(!HO) return null; const rk = L => L == null ? 0 : L === 3 ? 1 : L === 2 ? 2 : 3, L0 = fwAvail(0, t)[1], L1 = fwAvail(1, t)[1], Lb = rk(L0) >= rk(L1) ? L0 : L1;
        if(Lb == null) return null; return {e: 0, bs: Lb === 3 ? "3" : Lb === 2 ? "2" : "01", back: 0}; }`);
  rep("const fuX = (t, st) => { const C = FF.hazard,", `const fuX0 = (t, st) => { const C = HO, mm = t / 60;
      const monUp = (nxt.dragon != null && nxt.dragon <= t) || (nxt.baron != null && nxt.baron <= t), buffUp = baronUntil[0] > t || baronUntil[1] > t || elderUntil[0] > t || elderUntil[1] > t;
      const k2 = killLog.filter(e_ => e_[0] >= t - 120 && e_[0] < t).length;
      return C.intercept + C["minute 20-25"] * (mm >= 20 && mm < 25) + C["minute 25-30"] * (mm >= 25 && mm < 30) + C["minute 30-35"] * (mm >= 30 && mm < 35) + C["minute 35-999"] * (mm >= 35)
        + C.per_1k_abs_lead * Math.min(Math.abs(gd) / 1000, 15) + C.monster_up * monUp + C.buff_up * buffUp + C.log1p_kills_last_2min * Math.log1p(k2) + C.pace_style * pace_s
        + C["base 3 left"] * (st.bs === "3") + C["base 2 left"] * (st.bs === "2") + C["base 0-1 left"] * (st.bs === "01"); };
    const fuX = (t, st) => { if(st.e === 0) return fuX0(t, st); const C = FF.hazard,`);
  rep("capped, steps:", "capped, DI, WM, steps:");
  rep("window.SIM_ENGINE =", "window.M43_ENG =");
  new Function(src)();
  const E = window.M43_ENG, T = SIM_TABLES, SEEDS = window.M43_SEEDS || 50, D = T.cal.default, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  /* kill shape: real (WORLDS_LIVE: pl rows [role, player, champ, K, D, A, cs, csd15, dmg share, KP]) and sim (box score ps) */
  const RL = ["TOP", "JGL", "MID", "ADC", "SUP"], RK = ["top", "jng", "mid", "bot", "sup"];
  const shape = G => { const n = G.length, mg = G.map(g => Math.abs(g.kw - g.kl)), lk = G.map(g => g.kl);
    const kp = (who) => Object.fromEntries(RL.map((r, i) => [r, r3(G.reduce((a, g) => a + g[who][i], 0) / n)]));
    return {games: n, "kills per game": r3(G.reduce((a, g) => a + g.kw + g.kl, 0) / n), "kill margin (10/25/50/75/90%)": qq(mg), "loser kills (10/25/50/75/90%)": qq(lk),
      "games with the loser on 3 kills or fewer": r3(lk.filter(v => v <= 3).length / n), "games won by 15+ kills": r3(mg.filter(v => v >= 15).length / n),
      "winner's share of kills (mean)": r3(G.reduce((a, g) => a + g.kw / Math.max(1, g.kw + g.kl), 0) / n), "games the loser had more kills": r3(G.filter(g => g.kl > g.kw).length / n),
      "kill participation, winners (mean by role)": kp("kpw"), "kill participation, losers (mean by role)": kp("kpl")}; };
  const realShape = () => shape(WORLDS_LIVE.games.map(g => { const ws = g.w === g.blue ? "blue" : "red", ls = ws === "blue" ? "red" : "blue", K = s => g.pl[s].reduce((a, p) => a + p[3], 0);
    const kpOf = s => RL.map(r => { const p = g.pl[s].find(x => x[0] === r); return p && p[9] != null ? p[9] : 0; });
    return {kw: K(ws), kl: K(ls), kpw: kpOf(ws), kpl: kpOf(ls)}; }));
  const simShape = o => { const ws = o.winner, ls = ws === "blue" ? "red" : "blue", kb = o.kills[0], kr = o.kills[1], kw = ws === "blue" ? kb : kr, kl = ws === "blue" ? kr : kb;
    return {kw, kl, kpw: RK.map(r => (o.ps[ws][r] || {}).kp || 0), kpl: RK.map(r => (o.ps[ls][r] || {}).kp || 0)}; };
  const kOf = s => s.kind === "inhib" ? "inhib" : s.kind === "nexus" ? "nexus" : s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : /^T3 /.test(s.text) ? "T3" : "outer") : ["dragon", "elder", "baron", "herald", "grubs"].includes(s.kind) ? s.kind : null;
  const BASE = new Set(["T3", "inhib", "nxt"]), OPT = new Set(["dragon", "elder", "baron", "herald", "grubs", "inhib", "nxt", "nexus"]);
  const lane = txt => (txt.match(/(TOP|MID|BOT)/) || [])[1];
  /* rule breaks beyond 1 s rounding, as m27 */
  const breaks = o => { const c = {nxt_no_inhib: 0, nexus_no_inhib: 0, nexus_tower_standing: 0, inhib_already_down: 0, over_2_nxt_down: 0, inhib_before_t3: 0}, r = 1;
    const inh = {blue: [], red: []}, nx = {blue: [], red: []}, t3 = {blue: new Set(), red: new Set()};
    for(const s of o.steps){ const sd = s.side, t = s.t; if(!sd) continue;
      const dn = inh[sd].some(([tt]) => tt <= t && t < tt + 300 + r), ndMax = nx[sd].filter(x => x <= t && t < x + 180 + r).length, ndMin = nx[sd].filter(x => x + r <= t && t + r < x + 180).length;
      if(s.kind === "tower" && /^T3 /.test(s.text)) t3[sd].add(lane(s.text));
      if(s.kind === "inhib"){ const L = lane(s.text); if(!t3[sd].has(L)) c.inhib_before_t3++; if(inh[sd].some(([tt, l]) => l === L && tt + r <= t && t + r < tt + 300)) c.inhib_already_down++; inh[sd].push([t, L]); }
      else if(s.kind === "tower" && s.text === "nexus tower"){ if(!dn) c.nxt_no_inhib++; if(ndMin >= 2) c.over_2_nxt_down++; nx[sd].push(t); }
      else if(s.kind === "nexus"){ if(!dn) c.nexus_no_inhib++; if(ndMax < 2) c.nexus_tower_standing++; } }
    return c; };
  /* one game: the real reading (m28) of its play-by-play, plus open-lane idle times */
  const game = o => { const alive = (sd, t) => 5 - o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length;
    const objs = o.steps.map(s => ({t: s.t, w: s.side, k: kOf(s), L: lane(s.text || "")})).filter(q => q.k && q.w);
    const ks = o.steps.filter(s => s.kind === "kill"), Fl = []; let cur = null;
    ks.forEach(s => { if(!cur || s.t - cur.t1 > 20){ cur = {t0: s.t, t1: s.t, b: 0, r: 0}; Fl.push(cur); } cur.t1 = s.t; cur[s.side === "blue" ? "b" : "r"]++; });
    const sp = {blue: [], red: []}; Fl.forEach((f, j) => { const w = f.b > f.r ? "blue" : f.r > f.b ? "red" : null; if(!w) return; const nf = j + 1 < Fl.length ? Fl[j + 1].t0 : 1e9;
      let a = f.t1, last = f.t1; for(const q of objs.filter(q => q.w === w && f.t0 <= q.t && q.t < nf)){ if(q.t - a > CHAIN) break; a = Math.max(a, q.t); last = Math.max(last, q.t); } sp[w].push([f.t0, last]); });
    const fst = Fl.map(f => f.t0), role = new Map();
    for(const w of ["blue", "red"]){ const used = new Set();
      for(const a of objs.filter(q => q.w === w && BASE.has(q.k))){ if(used.has(a) || sp[w].some(([s0, s1]) => s0 <= a.t && a.t <= s1)) continue;
        used.add(a); role.set(a, "start"); const nf = fst.find(t => t > a.t) ?? 1e9; let an = a.t;
        for(const q of objs.filter(q => q.w === w && a.t < q.t && q.t < nf)){ if(q.t - an > CHAIN) break; an = Math.max(an, q.t); if(BASE.has(q.k)) used.add(q); if(OPT.has(q.k) && !role.has(q)) role.set(q, "chain"); } } }
    const B = objs.filter(q => BASE.has(q.k) || q.k === "nexus"); let out = 0, out10 = 0, starts = 0;
    B.forEach(q => { const p = sp[q.w].some(([s0, s1]) => s0 <= q.t && q.t <= s1) ? "window" : role.get(q) || "other";
      if(p !== "window"){ out++; const w = SI[q.w]; if(alive(w, q.t) === 5 && alive(1 - w, q.t) === 5) out10++; if(p === "start") starts++; } });
    const win = o.winner, lose = win === "blue" ? "red" : "blue", wt3 = B.filter(q => q.w === win && q.k === "T3").map(q => q.t), nx = B.filter(q => q.k === "nexus").map(q => q.t), inh = B.filter(q => q.k === "inhib").map(q => q.t);
    const idle = B.filter(q => q.k === "T3").map(q => { const nb = B.find(r => r.w === q.w && r.t > q.t && r.k !== "T3"); return (nb ? nb.t : o.sec) - q.t; });
    return {len: o.sec / 60, kills: o.kills[0] + o.kills[1], blue: o.winner === "blue", T3: B.filter(q => q.k === "T3").length, inhib: inh.length, nxt: B.filter(q => q.k === "nxt").length,
      out, out10, starts, back: wt3.length > 0 && B.some(q => q.w === lose && q.k === "T3" && q.t > wt3[0]),
      t3nx: nx.length && wt3.length ? nx[0] - wt3[0] : null, inx: nx.length && inh.length ? nx[0] - inh[0] : null, idle, br: breaks(o)}; };
  const summ = G => { const n = G.length, idle = G.flatMap(g => g.idle), out = G.reduce((a, g) => a + g.out, 0), br = {};
    G.forEach(g => { for(const k in g.br) br[k] = (br[k] || 0) + g.br[k]; });
    return {games: n, "length min (10/25/50/75/90%)": qq(G.map(g => g.len)), "45+ min": r3(G.filter(g => g.len >= 45).length / n), "50+ min": r3(G.filter(g => g.len >= 50).length / n),
      "kills per game": r3(G.reduce((a, g) => a + g.kills, 0) / n), "blue win": r3(G.filter(g => g.blue).length / n),
      "per game (both sides)": {T3: r3(G.reduce((a, g) => a + g.T3, 0) / n), inhib: r3(G.reduce((a, g) => a + g.inhib, 0) / n), nxt: r3(G.reduce((a, g) => a + g.nxt, 0) / n)},
      "base takes outside windows per game": r3(out / n), "outside pushes started per game": r3(G.reduce((a, g) => a + g.starts, 0) / n), "outside takes with all 10 alive": out ? r3(G.reduce((a, g) => a + g.out10, 0) / out) : null,
      "loser opens a lane back": r3(G.filter(g => g.back).length / n),
      "winner's first T3 to the Nexus s": qq(G.map(g => g.t3nx).filter(v => v != null)), "first inhibitor to the Nexus s": qq(G.map(g => g.inx).filter(v => v != null)),
      "open lane left open: s from a T3 to that side's next base take (10/25/50/75/90%)": qq(idle), "open lane left 3+ min": r3(idle.filter(v => v >= 180).length / idle.length),
      "open lane left 5+ min": r3(idle.filter(v => v >= 300).length / idle.length), "rule breaks beyond 1 s rounding": br}; };
  /* m36's fight starts by dead edge and base state (same reading), and m33's Nexus share of won fights with the base open */
  const RANK = {"no lane open": 0, "3 left": 1, "2 left": 2, "0-1 left": 3}, bstate = L => L == null ? "no lane open" : L === 3 ? "3 left" : L === 2 ? "2 left" : "0-1 left";
  const starts = (o, acc) => { const dead = (sd, t) => o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length;
    const mine = {blue: [], red: []}; o.steps.forEach(s => { if(!s.side) return; const k = s.kind === "inhib" ? "inhib" : s.kind === "tower" && s.text === "nexus tower" ? "nxt" : s.kind === "tower" && /^T3 /.test(s.text) ? "T3" : null; if(k) mine[s.side].push([s.t, k]); });
    const left = (sd, t) => { const pre = mine[sd].filter(x => x[0] < t); if(!pre.some(x => x[1] === "T3")) return null; const inh = pre.some(x => x[1] === "inhib" && t - 300 < x[0]), nxd = Math.min(2, pre.filter(x => x[1] === "nxt" && t - 180 < x[0]).length); return (2 - nxd) + (inh ? 0 : 1); };
    const ks = o.steps.filter(s => s.kind === "kill").map(s => [s.t, s.side]); const grp = []; let g_ = -1; ks.forEach((k, j) => { if(j === 0 || k[0] - ks[j - 1][0] > 20) g_++; grp.push(g_); });
    for(let t = 840; t + 10 <= o.sec; t += 10){ if(o.WM != null && t >= o.WM * 60) break; let lk = -1e9; for(const k of ks){ if(k[0] < t) lk = k[0]; else break; } if(t - lk < 20) continue;
      const db = dead(0, t), dr = dead(1, t), e = Math.min(3, Math.abs(db - dr)); let ah = null, bs;
      if(e){ ah = db < dr ? "blue" : "red"; bs = bstate(left(ah, t)); } else bs = [bstate(left("blue", t)), bstate(left("red", t))].sort((a, b) => RANK[b] - RANK[a])[0];
      const key = `dead edge ${e < 3 ? e : "3+"}, ${bs}`, A = acc[key] = acc[key] || [0, 0, 0, 0];
      const j0 = ks.findIndex(k => k[0] >= t && k[0] < t + 10); A[0]++; if(j0 >= 0){ A[1]++; if(ah){ const fk = ks.filter((k, j) => grp[j] === grp[j0]), nb = fk.filter(k => k[1] === "blue").length, nr = fk.length - nb; if(nb !== nr){ A[2]++; if((nb > nr ? "blue" : "red") === ah) A[3]++; } } } } };
  const nexusOpen = (o, acc) => (o.windows || []).filter(w => !w.outside && w.left != null).forEach(w => { const A = acc[w.left] = acc[w.left] || [0, 0]; A[0]++; if(w.took.includes("nexus")) A[1]++; });
  const run = cal => { const S = new E.Sim(T.P, cal), G = [], st = {}, nx = {}, K = []; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); G.push(game(o)); starts(o, st); nexusOpen(o, nx); K.push(simShape(o)); } });
    const out = summ(G); out["won fights with the base open per game"] = r3(Object.values(nx).reduce((a, v) => a + v[0], 0) / G.length);
    out["Nexus share of won fights with the base open, by structures left (fights, share)"] = Object.fromEntries(Object.entries(nx).map(([k, v]) => [k, [v[0], r3(v[1] / v[0])]]));
    out["fight starts per 10 s (slices, rate, ahead side wins; slices after the winner is set dropped)"] = Object.fromEntries(Object.entries(st).sort().map(([k, v]) => [k, [v[0], Math.round(v[1] / v[0] * 10000) / 10000, v[2] ? r3(v[3] / v[2]) : null]]));
    out["kill shape"] = shape(K); return out; };
  const R = {engine: "test copy of js/sim-engine.js (v57) in page memory, m42 app block", drafts: drafts.length, seeds: SEEDS, "real Worlds kill shape (72 games)": realShape()};
  const OFF = {open_window: "off", open_fights: "off"};
  let same = 0, n = 0; const Aeng = new SIM_ENGINE.Sim(T.P, D), Boff = new E.Sim(T.P, Object.assign({}, D, OFF));
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = Aeng.run(x, seedOf(gi, i), true), b = Boff.run(x, seedOf(gi, i), true); n++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["test copy with both off = app engine v57 (games)"] = [same, n];
  R.v57 = run(Object.assign({}, D, OFF)); R.A = run(Object.assign({}, D, {open_fights: "off"})); R.B = run(Object.assign({}, D, {open_window: "off"})); R["A + B"] = run(D);
  /* Luke's v57 series HLE 3-1 DK, game 1 (seed 3922019412138416): v57 must reproduce the export (DK, 2573 s = 42:53, kills 6-25) */
  const g1 = E.inputs(T, "HLE", "DK", {top: "Gnar", jng: "Lee Sin", mid: "Orianna", bot: "Lucian", sup: "Alistar"}, {top: "Ornn", jng: "Qiyana", mid: "Syndra", bot: "Kai'Sa", sup: "Renata Glasc"}).x;
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  R["HLE v DK game 1 (seed 3922019412138416)"] = Object.fromEntries([["v57", OFF], ["A", {open_fights: "off"}], ["B", {open_window: "off"}], ["A + B", {}]].map(([k, c]) => { const o = new E.Sim(T.P, Object.assign({}, D, c)).run(g1, 3922019412138416, true);
    return [k, {winner: o.winner, sec: o.sec, len: mmss(o.sec), kills: o.kills, base: o.steps.filter(s => ["inhib", "nexus"].includes(s.kind) || (s.kind === "tower" && (s.text === "nexus tower" || /^T3 /.test(s.text)))).map(s => `${mmss(s.t)} ${s.side} ${s.text}`)}]; }));
  window.M43_RESULT = R; return "done";
})();
