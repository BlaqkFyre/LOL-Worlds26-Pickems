/* Lost kills fix + open-base finishing, engine-copy test (29 Nov 2026 AEST; research/memory/kill-shape-plan.md; Luke: "Yes" to testing
   the lost-kills fix with A + B, "also do a pass on the sim"). An engine copy in page memory only (js/sim-engine.js is not changed) with:
     cal.lost_kills ("v1" / "off"): each fight's players (kill credit v2's joint draw of both sides' sets) are drawn only among the sets
       whose members are all alive at the fight's start (the same fitted probabilities, renormalised; if no set is possible, the old draw),
       so the fight's drawn kills can land (m47: kills were skipped when the drawn players were dead);
     cal.open_window / cal.open_fights: A and B from m42 (as m43).
   Versions, 72 Worlds drafts x SEEDS (window.M48_SEEDS, default 50): v57 (all off; must equal the app engine), fix, A + B, fix + A + B.
   Measures: m30's (length, base takes, rule breaks), m43's Nexus share of open-base won fights, m47's kill shape (kills per game, 40+ /
   15 or fewer, loser kills, role kill share, kill participation, assists per kill, kills per fight by lead, by game length), and kills
   drawn v landed. Results copied to research/model/memory/m48_kills_finish_test.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m48=" + Date.now())).text();
  const M42 = await (await fetch("research/model/memory/m42_open_base_fit.json?m48=" + Date.now())).json();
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
  rep("ci = rng.pick(FPd.idx, KC2.probs[fpw * KC2.ng + nb2]);", "ci = LKF ? lkPick(FPd, KC2.probs[fpw * KC2.ng + nb2], s, o, dead) : rng.pick(FPd.idx, KC2.probs[fpw * KC2.ng + nb2]);");
  rep("const FWO = (SR && FW && FW.outside) ? FW.outside : null;", `const FWO = (SR && FW && FW.outside) ? FW.outside : null;
    const LKF = g0(cal, "lost_kills", "v1") === "v1";
    const lkPick = (FPd, pr, s, o, dd) => { const ok = FPd.idx.filter(ci => FPd.subs[Math.floor(ci / 31)].every(i => !dd[s].has(i)) && FPd.subs[ci % 31].every(i => !dd[o].has(i)));
      const pp = ok.map(ci => pr[ci]), tot = pp.reduce((a_, b_) => a_ + b_, 0); return tot > 0 ? rng.pick(ok, norm(pp)) : rng.pick(FPd.idx, pr); };`);
  rep('if(log && (fk[0] || fk[1])) fights.push({t: Math.floor(tf), f: fid, b: fk[0], r: fk[1], type: ftype, gd});', 'if(log) FDL.push([n, fk[0] + fk[1], Math.abs(gd) / 1000]); if(log && (fk[0] || fk[1])) fights.push({t: Math.floor(tf), f: fid, b: fk[0], r: fk[1], type: ftype, gd});');
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = []; let WM = null;", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [], FDL = []; let WM = null;");
  rep("capped, steps:", "capped, DI, WM, FDL, steps:");
  rep("window.SIM_ENGINE =", "window.M48_ENG =");
  new Function(src)();
  const E = window.M48_ENG, T = SIM_TABLES, SEEDS = window.M48_SEEDS || 50, D = T.cal.default, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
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
  /* kill shape (m44) and fight rate (m45) from each game */
  const RK = ["top", "jng", "mid", "bot", "sup"], LB = [[0, 28, "under 28"], [28, 33, "28-33"], [33, 38, "33-38"], [38, 45, "38-45"], [45, 999, "45+"]];
  const LEADB = a => a < 2 ? "0-2k" : a < 5 ? "2-5k" : a < 10 ? "5-10k" : "10k+";
  const kshape = o => { const ws = o.winner, ls = ws === "blue" ? "red" : "blue", kw = o.kills[ws === "blue" ? 0 : 1], kl = o.kills[ws === "blue" ? 1 : 0];
    const kt = o.steps.filter(s => s.kind === "kill").map(s => s.t); let f = null; const fs = []; kt.forEach(t => { if(!f || t - f.last > 20){ f = {t0: t, last: t, n: 0}; fs.push(f); } f.last = t; f.n++; });
    return {kw, kl, len: o.sec / 60, W: RK.map(r => o.ps[ws][r]), L: RK.map(r => o.ps[ls][r]), fights: fs.map(f => [f.n, LEADB(Math.abs(o.gd[Math.floor(f.t0 / 60)] || 0) / 1000)])}; };
  const ksum = K => { const n = K.length, tot = K.map(g => g.kw + g.kl), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const out = {"kills per game (10/25/50/75/90%)": qq(tot), "kills per game (mean)": r3(mean(tot)), "games with 40 or more kills": r3(tot.filter(v => v >= 40).length / n), "games with 15 or fewer kills": r3(tot.filter(v => v <= 15).length / n),
      "loser kills (10/25/50/75/90%)": qq(K.map(g => g.kl)), "games with the loser on 3 kills or fewer": r3(K.filter(g => g.kl <= 3).length / n), "games won by 15+ kills": r3(K.filter(g => g.kw - g.kl >= 15).length / n),
      "winner's share of kills (mean)": r3(mean(K.map(g => g.kw / Math.max(1, g.kw + g.kl))))};
    for(const [who, nm, tk] of [["W", "winners", "kw"], ["L", "losers", "kl"]]){ const Q = K.filter(g => g[tk] > 0);
      out[`kill share by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(Q.reduce((a, g) => a + g[who][i].k, 0) / Q.reduce((a, g) => a + g[tk], 0))]));
      out[`kill participation by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(mean(Q.map(g => (g[who][i].k + g[who][i].a) / g[tk])))]));
      out[`assists per team kill, ${nm}`] = r3(Q.reduce((a, g) => a + g[who].reduce((x, p) => x + p.a, 0), 0) / Q.reduce((a, g) => a + g[tk], 0)); }
    const lb = {}; K.forEach(g => { const b = LB.find(([lo, hi]) => lo <= g.len && g.len < hi)[2]; const z = lb[b] = lb[b] || [0, 0, 0, 0]; z[0]++; z[1] += g.kw + g.kl; z[2] += (g.kw + g.kl) / g.len; z[3] += g.kw + g.kl >= 40; });
    out["by game length (games, kills per game, kills per minute, 40+ share)"] = Object.fromEntries(LB.map(([, , b]) => [b, lb[b] ? [lb[b][0], r3(lb[b][1] / lb[b][0]), r3(lb[b][2] / lb[b][0]), r3(lb[b][3] / lb[b][0])] : null]));
    const fl = {}; K.forEach(g => g.fights.forEach(([nn, b]) => { const z = fl[b] = fl[b] || [0, 0, 0]; z[0]++; z[1] += nn; z[2] += nn === 1; }));
    out["kills per fight by gold lead (fights, kills per fight, 1-kill share)"] = Object.fromEntries(["0-2k", "2-5k", "5-10k", "10k+"].map(b => [b, fl[b] ? [fl[b][0], Math.round(fl[b][1] / fl[b][0] * 100) / 100, r3(fl[b][2] / fl[b][0])] : null]));
    return out; };
  const nexusOpen = (o, acc) => (o.windows || []).filter(w => !w.outside && w.left != null).forEach(w => { const A = acc[w.left] = acc[w.left] || [0, 0]; A[0]++; if(w.took.includes("nexus")) A[1]++; });
  const run = cal => { const S = new E.Sim(T.P, cal), G = [], K = [], nx = {}, dl = {}; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); G.push(game(o)); K.push(kshape(o)); nexusOpen(o, nx);
      o.FDL.forEach(([dn, ln, a]) => { const b = a < 2 ? "0-2k" : a < 5 ? "2-5k" : a < 10 ? "5-10k" : "10k+", z = dl[b] = dl[b] || [0, 0, 0]; z[0]++; z[1] += dn; z[2] += ln; }); } });
    const out = summ(G); out["kill shape"] = ksum(K);
    out["Nexus share of open-base won fights by structures left (fights, share)"] = Object.fromEntries(Object.entries(nx).map(([k, v]) => [k, [v[0], r3(v[1] / v[0])]]));
    out["kills drawn v landed per fight by lead (fights, drawn, landed)"] = Object.fromEntries(Object.entries(dl).sort().map(([k, z]) => [k, [z[0], Math.round(z[1] / z[0] * 100) / 100, Math.round(z[2] / z[0] * 100) / 100]]));
    return out; };
  const R = {engine: "test copy of js/sim-engine.js (v57) in page memory, lost-kills fix + m42 app block", drafts: drafts.length, seeds: SEEDS};
  const OFF = {lost_kills: "off", open_window: "off", open_fights: "off"};
  let same = 0, n = 0; const Aeng = new SIM_ENGINE.Sim(T.P, D), Boff = new E.Sim(T.P, Object.assign({}, D, OFF));
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = Aeng.run(x, seedOf(gi, i), true), b = Boff.run(x, seedOf(gi, i), true); n++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["test copy with all off = app engine v57 (games)"] = [same, n];
  R.v57 = run(Object.assign({}, D, OFF)); R.fix = run(Object.assign({}, D, {open_window: "off", open_fights: "off"})); R["A + B"] = run(Object.assign({}, D, {lost_kills: "off"})); R["fix + A + B"] = run(D);
  window.M48_RESULT = R; return "done";
})();
