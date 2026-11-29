/* v57 check: follow-up fights (29 Nov 2026 AEST; research/memory/fight-start-plan.md, "Checks before reporting done"). Pasted into a tab
   of the app served locally, after the build (js/sim-engine.js with fight_follow, js/sim-tables.js with SIM_TABLES.follow).
   1. Replay: fingerprints of every game record (winner, length, steps, box score) over 72 Worlds drafts x 20 seeds, default and alt cal:
      v57 with fight_follow "off" = the v56 engine (research/local/memory/sim-engine_v56.js, loaded as a second copy); with structure_rules
      off too = v55 (f86fb56 / f19b0453, m27); with fight_window off too = v54 (cb7225e9 / c993b12b, m22).
   2. Shape, v57 v v56 (72 drafts x SEEDS, window.M40_SEEDS default 50; seeds as m22 / m27 / m28): m30's measures (length, base takes,
      open lanes, rule breaks), m36's fight starts per 10 s by dead edge and base state with the ahead side's win share, m33's Nexus share
      of won fights with the base open. Read from a copy of the app engine that only also returns its death log (checked = the app engine).
   3. Game 2 of Luke's T1 v TES series (seed 3187772510790416): base structures and the follow-up fights drawn (start second, slice).
   Results copied to research/model/memory/m40_app_check.json. */
(async () => {
  const T = SIM_TABLES; if(!T.follow) throw new Error("SIM_TABLES.follow missing: tables not written");
  let src = await (await fetch("js/sim-engine.js?m40=" + Date.now())).text(), old = await (await fetch("research/local/memory/sim-engine_v56.js?m40=" + Date.now())).text();
  const rep = (a, b) => { const n = src.split(a).length - 1; if(n !== 1) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("capped, steps:", "capped, DI, steps:");
  rep("if(f >= nf){ if(!FF) break; FUT = fuNext(); if(FUT == null) break; }", "if(f >= nf){ if(!FF) break; FUT = fuNext(); if(FUT == null) break; if(log) FUL.push(Math.floor(FUT)); }");
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [], FUL = [];");
  rep("capped, DI, steps:", "capped, DI, FUL, steps:");
  rep("window.SIM_ENGINE =", "window.M40_ENG =");
  new Function(src)(); new Function(old.replace("window.SIM_ENGINE =", "window.M40_V56 ="))();
  const E = window.M40_ENG, A_ = SIM_ENGINE, V56 = window.M40_V56, SEEDS = window.M40_SEEDS || 50, D = T.cal.default, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const fp = (S, n) => { let h = 2166136261 >>> 0; const mix = s => { for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
    drafts.forEach((x, gi) => { for(let i = 0; i < n; i++){ const o = S.run(x, seedOf(gi, i), true); mix(JSON.stringify([o.winner, o.sec, o.kills, o.steps, o.ps])); } }); return h.toString(16); };
  const R = {drafts: drafts.length, seeds: SEEDS, replay: {}};
  for(const k of ["default", "alt"]){
    const c = T.cal[k], off = Object.assign({}, c, {fight_follow: "off"});
    R.replay[k] = {"v57 off": fp(new A_.Sim(T.P, off), 20), "v56 engine": fp(new V56.Sim(T.P, c), 20),
      "v57 off + structure_rules off": fp(new A_.Sim(T.P, Object.assign({}, off, {structure_rules: "off"})), 20), "v55 (m27)": k === "default" ? "f86fb56" : "f19b0453",
      "v57 off + structure_rules + fight_window off": fp(new A_.Sim(T.P, Object.assign({}, off, {structure_rules: "off", fight_window: "off"})), 20), "v54 (m22)": k === "default" ? "cb7225e9" : "c993b12b",
      "v57 on": fp(new A_.Sim(T.P, c), 20)};
    const r = R.replay[k]; r["off = v56"] = r["v57 off"] === r["v56 engine"]; r["= v55"] = r["v57 off + structure_rules off"] === r["v55 (m27)"]; r["= v54"] = r["v57 off + structure_rules + fight_window off"] === r["v54 (m22)"]; }
  let same = 0, n = 0; const Aeng = new A_.Sim(T.P, D), Beng = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = Aeng.run(x, seedOf(gi, i), true), b = Beng.run(x, seedOf(gi, i), true); n++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["measuring copy = app engine, v57 on (games)"] = [same, n];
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
    for(let t = 840; t + 10 <= o.sec; t += 10){ let lk = -1e9; for(const k of ks){ if(k[0] < t) lk = k[0]; else break; } if(t - lk < 20) continue;
      const db = dead(0, t), dr = dead(1, t), e = Math.min(3, Math.abs(db - dr)); let ah = null, bs;
      if(e){ ah = db < dr ? "blue" : "red"; bs = bstate(left(ah, t)); } else bs = [bstate(left("blue", t)), bstate(left("red", t))].sort((a, b) => RANK[b] - RANK[a])[0];
      const key = `dead edge ${e < 3 ? e : "3+"}, ${bs}`, A = acc[key] = acc[key] || [0, 0, 0, 0];
      const j0 = ks.findIndex(k => k[0] >= t && k[0] < t + 10); A[0]++; if(j0 >= 0){ A[1]++; if(ah){ const fk = ks.filter((k, j) => grp[j] === grp[j0]), nb = fk.filter(k => k[1] === "blue").length, nr = fk.length - nb; if(nb !== nr){ A[2]++; if((nb > nr ? "blue" : "red") === ah) A[3]++; } } } } };
  const nexusOpen = (o, acc) => (o.windows || []).filter(w => !w.outside && w.left != null).forEach(w => { const A = acc[w.left] = acc[w.left] || [0, 0]; A[0]++; if(w.took.includes("nexus")) A[1]++; });
  const run = cal => { const S = new E.Sim(T.P, cal), G = [], st = {}, nx = {}; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); G.push(game(o)); starts(o, st); nexusOpen(o, nx); } });
    const out = summ(G); out["won fights with the base open per game"] = r3(Object.values(nx).reduce((a, v) => a + v[0], 0) / G.length);
    out["Nexus share of won fights with the base open, by structures left (fights, share)"] = Object.fromEntries(Object.entries(nx).map(([k, v]) => [k, [v[0], r3(v[1] / v[0])]]));
    out["fight starts per 10 s (slices, rate, ahead side wins)"] = Object.fromEntries(Object.entries(st).sort().map(([k, v]) => [k, [v[0], Math.round(v[1] / v[0] * 10000) / 10000, v[2] ? r3(v[3] / v[2]) : null]]));
    return [out, G]; };
  const OFF = Object.assign({}, D, {fight_follow: "off"});
  const [v56] = run(OFF), [v57] = run(D);
  R.v56 = v56; R.v57 = v57;
  const g2 = A_.inputs(T, "T1", "TES", {top: "Jayce", jng: "Jarvan IV", mid: "Viktor", bot: "Xayah", sup: "Poppy"}, {top: "K'Sante", jng: "Pantheon", mid: "Syndra", bot: "Kalista", sup: "Seraphine"}).x;
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const o2 = new E.Sim(T.P, D).run(g2, 3187772510790416, true);
  R["T1 v TES game 2 (seed 3187772510790416), v57"] = {winner: o2.winner, sec: o2.sec, kills: o2.kills, "follow-up fights drawn (start)": o2.FUL.map(mmss),
    base: o2.steps.filter(s => ["inhib", "nexus"].includes(s.kind) || (s.kind === "tower" && (s.text === "nexus tower" || /^T3 /.test(s.text)))).map(s => `${mmss(s.t)} ${s.side} ${s.text}`)};
  window.M40_RESULT = R; return "done";
})();
