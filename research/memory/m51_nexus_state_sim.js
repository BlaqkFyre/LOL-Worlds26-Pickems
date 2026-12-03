/* The Nexus and the losers' respawns, sim side (1 Dec 2026 AEST; Luke: "Yes, measure it"). m51_nexus_state.py's readings on the app's
   engine: 72 Worlds drafts x SEEDS (window.M51_SEEDS, default 50; seeds as m22 / m50), v58 and v57 (open_window, open_fights, take_rules
   "off"), default cal. Read through a copy of the app engine that only also returns its death log ([victim side, time, back]).
     losers alive      at the Nexus second (dead from the kill's second until back, as the real reading)
     last won fight    kills under 20 s apart, more kills wins; the winners' last won fight before the Nexus
     in the window     no fight started since, each winners' event (kills excluded, lane towers included) within 60 s of the previous
     all back since    the losers all alive at some whole second between that fight's last kill and the Nexus
     open time         seconds the Nexus stood open before it fell (an inhibitor down under 300 s, two nexus towers down under 180 s,
                       counted back second by second), and the seconds of it with all 5 losers alive
     stalls            seconds either side's Nexus stood open earlier without falling (same rule)
   Pasted into a tab of the app served locally. Results copied to research/model/memory/m51_nexus_state_sim.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m51=" + Date.now())).text();
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("capped, steps:", "capped, DI, steps:"); rep("window.SIM_ENGINE =", "window.M51_ENG =");
  new Function(src)();
  const E = window.M51_ENG, A_ = SIM_ENGINE, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M51_SEEDS || 50, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  /* the copy must give the app's games */
  let same = 0, nn = 0; const A0 = new A_.Sim(T.P, D), S0 = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A0.run(x, seedOf(gi, i), true), b = S0.run(x, seedOf(gi, i), true); nn++;
    if(JSON.stringify([a.winner, a.sec, a.kills, a.steps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps])) same++; } });
  const OBJ = new Set(["dragon", "elder", "baron", "herald", "grubs", "tower", "inhib", "nexus"]);
  const kindOf = s => s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : /^T3 /.test(s.text) ? "T3" : "outer") : s.kind;
  const row = o => {
    const st = o.steps, nx = st.find(s => s.kind === "nexus"); if(!nx) return null;
    const tN = nx.t, w = nx.side, ws = SI[w], os = 1 - ws, lo = w === "blue" ? "red" : "blue";
    const alive = (sd, t) => 5 - Math.min(5, o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length);
    const K = st.filter(s => s.kind === "kill" && s.t <= tN), F = [];
    K.forEach(k => { const f = F[F.length - 1]; if(f && k.t - f.t1 <= 20){ f.t1 = k.t; f.n[k.side]++; } else F.push({t0: k.t, t1: k.t, n: {blue: k.side === "blue" ? 1 : 0, red: k.side === "red" ? 1 : 0}}); });
    F.forEach(f => { f.w = f.n.blue > f.n.red ? "blue" : f.n.red > f.n.blue ? "red" : null; });
    const objs = st.filter(s => OBJ.has(s.kind) && s.side).map(s => [s.t, s.side, kindOf(s)]);
    const r = {losers_alive: alive(os, tN)}; let wi = -1; F.forEach((f, i) => { if(f.w === w) wi = i; });
    if(wi >= 0){ const f = F[wi], nf = wi + 1 < F.length ? F[wi + 1].t0 : 1e9; let anchor = f.t1, inw = false;
      for(const ob of objs){ if(ob[1] !== w || ob[0] < f.t0) continue; if(ob[0] >= nf || ob[0] - anchor > CHAIN) break; if(ob[2] === "nexus"){ inw = true; break; } anchor = Math.max(anchor, ob[0]); }
      let ab = false; for(let t = Math.floor(f.t1) + 1; t < tN; t++) if(alive(os, t) === 5){ ab = true; break; }
      Object.assign(r, {since_fight: tN - f.t1, in_window: inw, all_back_since: ab}); }
    else Object.assign(r, {since_fight: null, in_window: false, all_back_since: true});
    const openAt = (s, t) => { const ih = objs.filter(b => b[1] === s && b[2] === "inhib" && t - 300 < b[0] && b[0] < t).length, nt = objs.filter(b => b[1] === s && b[2] === "nxt" && t - 180 < b[0] && b[0] < t).length; return ih > 0 && nt >= 2; };
    let op = 0, op5 = 0, t = tN - 1; while(t > 0 && openAt(w, t)){ op++; if(alive(os, t) === 5) op5++; t--; }
    let stall = 0; for(const s of ["blue", "red"]){ const end = tN - (s === w ? op : 0); for(let u = 1; u < end; u++) if(openAt(s, u)) stall++; }
    return Object.assign(r, {open_s: op, open_all5_s: op5, stall_s: stall}); };
  const summ = R => { const n = R.length, la = R.map(r => r.losers_alive), op = R.map(r => r.open_s);
    return {games: n, "losers alive at the Nexus (share 0..5)": [0, 1, 2, 3, 4, 5].map(k => r3(la.filter(x => x === k).length / n)),
      "Nexus with all 5 losers alive (share)": r3(la.filter(x => x === 5).length / n),
      "Nexus in a won-fight window (share)": r3(R.filter(r => r.in_window).length / n),
      "losers all back since the winners' last won fight (share)": r3(R.filter(r => r.all_back_since).length / n),
      "s since the winners' last won fight (q10, 25, 50, 75, 90)": qq(R.filter(r => r.since_fight != null).map(r => r.since_fight)),
      "Nexus open s before it fell (q10, 25, 50, 75, 90)": qq(op),
      "Nexus open over 60 / 120 / 180 s (share)": [60, 120, 180].map(c => r3(op.filter(x => x > c).length / n)),
      "open s with all 5 losers alive, games with any (share | q50 of those)": [r3(R.filter(r => r.open_all5_s > 0).length / n), qq(R.filter(r => r.open_all5_s > 0).map(r => r.open_all5_s))],
      "Nexus open earlier without falling: games with any (share | q50 s of those | share over 60 s)": [r3(R.filter(r => r.stall_s > 0).length / n), qq(R.filter(r => r.stall_s > 0).map(r => r.stall_s)), r3(R.filter(r => r.stall_s > 60).length / n)]}; };
  const run = cal => { const S = new E.Sim(T.P, cal), R = []; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const r = row(S.run(x, seedOf(gi, i), true)); if(r) R.push(r); } }); return summ(R); };
  const out = {source: "research/memory/m51_nexus_state_sim.js (1 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, "copy = app engine (games)": `${same} / ${nn}`};
  out.v58 = run(D); out.v57 = run(Object.assign({}, D, {open_window: "off", open_fights: "off", take_rules: "off"}));
  window.M51_RESULT = out; return "done";
})();
