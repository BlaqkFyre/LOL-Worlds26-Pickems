/* State-based base model, step 0 (sim side; 29 Nov 2026 AEST; research/memory/base-state-plan.md). The same counts as
   m28_base_state_measure.py, for the app's v56 engine, from an instrumented copy built in page memory only (js/sim-engine.js is not
   changed): each death is logged as [victim side, time, respawn], and each step carries the path that placed it (window: fwRun after a
   won fight; chain: fwRun outside; segment: the lane-tower draws; minute: the per-minute base push). Paths as the real script:
   window = inside one of the side's own won-fight windows (the fight's start to its last window take), chain = a later step of an outside
   chain, start = any other base take (the anchor of an outside chain: a T3 from the segment draws or the per-minute push's first take).
   Run with `await` in a tab of the app served locally; 72 Worlds drafts x SEEDS (window.M28_SEEDS, default 50; seeds as m22 / m27).
   Results copied to research/model/memory/m28_sim_trace.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m28=" + Date.now())).text();
  const rep = (a, b, all) => { const n = src.split(a).length - 1; if(n !== (all || 1) ) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; const DI = []; let CURPATH = \"minute\";");
  rep("respawn[o][v] = tk + deathWait(v, tk);", "respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v]]);", 3);
  rep("kind, text}, who || {})", "kind, text, path: CURPATH}, who || {})");
  rep("const fwRun = (w, tf, t1, outside = 0, j0 = 0) => {", "const fwRun = (w, tf, t1, outside = 0, j0 = 0) => { const _pp = CURPATH; CURPATH = outside ? \"chain\" : \"window\";");
  rep("if(rec){ rec.took = took; windows.push(rec); } };", "CURPATH = _pp; if(rec){ rec.took = took; windows.push(rec); } };");
  rep("const L = LANES[li]; if(seg[s][li] >= 15) continue;", "CURPATH = \"segment\"; const L = LANES[li]; if(seg[s][li] >= 15) continue;");
  rep("if(FWO){   /* structure rules v1, part 3: a T3", "CURPATH = \"minute\"; if(FWO){   /* structure rules v1, part 3: a T3");
  rep("capped, steps:", "capped, DI, steps:");
  rep("window.SIM_ENGINE =", "window.M28_ENG =");
  new Function(src)();
  const E = window.M28_ENG, T = SIM_TABLES, SEEDS = window.M28_SEEDS || 50, D = T.cal.default;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const kindOf = s => s.kind === "inhib" ? "inhib" : s.kind === "nexus" ? "nexus" : s.kind === "tower" && s.text === "nexus tower" ? "nxt" : s.kind === "tower" && /^T3 /.test(s.text) ? "T3" : null;
  /* one game: its base takes with path and players alive, and the per-game counts */
  const game = o => {
    const alive = (x, t) => 5 - o.DI.filter(d => d[0] === x && d[1] <= t && t < d[2]).length;
    const allBack = (x, t) => { const b = o.DI.filter(d => d[0] === x && d[1] <= t && t < d[2]).map(d => d[2] - t); return b.length ? Math.max(...b) : 0; };
    const recs = (o.windows || []).filter(w => !w.outside).sort((a, b) => a.t0 - b.t0), spans = {blue: [], red: []};
    recs.forEach(r => { const nx = recs.find(q => q.w === r.w && q.t0 > r.t0); const end = Math.max(r.t1, ...o.steps.filter(s => s.side === r.w && s.path === "window" && s.t >= r.t0 && (!nx || s.t < nx.t0)).map(s => s.t));
      spans[r.w].push([r.t0, end]); });
    const takes = [];
    o.steps.forEach(s => { const k = kindOf(s); if(!k || !s.side) return; const w = SI[s.side], en = 1 - w;
      const path = s.path === "chain" ? "chain" : (s.path === "window" || spans[s.side].some(([a, b]) => a <= s.t && s.t <= b)) ? "window" : "start";
      takes.push({t: s.t, side: s.side, kind: k, path, via: s.path, own: alive(w, s.t), enemy: alive(en, s.t), all_back_s: Math.round(allBack(en, s.t)), text: s.text}); });
    const win = o.winner, lose = win === "blue" ? "red" : "blue", wt3 = takes.filter(x => x.side === win && x.kind === "T3").map(x => x.t), nx = takes.filter(x => x.kind === "nexus").map(x => x.t), inh = takes.filter(x => x.kind === "inhib").map(x => x.t);
    return {takes, len_min: o.sec / 60, T3: takes.filter(x => x.kind === "T3").length, inhib: inh.length, nxt: takes.filter(x => x.kind === "nxt").length,
      loser_opens_back: wt3.length > 0 && takes.some(x => x.side === lose && x.kind === "T3" && x.t > wt3[0]),
      winner_T3_to_nexus_s: nx.length && wt3.length ? nx[0] - wt3[0] : null, inhib_to_nexus_s: nx.length && inh.length ? nx[0] - inh[0] : null};
  };
  const S = new E.Sim(T.P, D), G = [];
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++) G.push(game(S.run(x, seedOf(gi, i), true))); });
  const summ = G => { const n = G.length, T_ = G.flatMap(g => g.takes), r = {games: n, "length min (10/25/50/75/90%)": qq(G.map(g => g.len_min)), "45+ min": r3(G.filter(g => g.len_min >= 45).length / n),
      "per game (both sides)": {T3: r3(G.reduce((a, g) => a + g.T3, 0) / n), inhib: r3(G.reduce((a, g) => a + g.inhib, 0) / n), nxt: r3(G.reduce((a, g) => a + g.nxt, 0) / n)},
      "loser opens a lane back (share of games)": r3(G.filter(g => g.loser_opens_back).length / n),
      "winner's first T3 to the Nexus s": qq(G.map(g => g.winner_T3_to_nexus_s).filter(v => v != null)), "first inhibitor to the Nexus s": qq(G.map(g => g.inhib_to_nexus_s).filter(v => v != null))};
    r["base takes per game by path"] = Object.fromEntries(["window", "start", "chain"].map(p => [p, r3(T_.filter(x => x.path === p).length / n)]));
    r["start takes per game by where they came from (segment = T3 draws, minute = per-minute push)"] = Object.fromEntries(["segment", "minute", "window", "chain"].map(p => [p, r3(T_.filter(x => x.path === "start" && x.via === p).length / n)]));
    r["base takes per game by kind and path"] = Object.fromEntries(["T3", "inhib", "nxt", "nexus"].map(k => [k, Object.fromEntries(["window", "start", "chain"].map(p => [p, r3(T_.filter(x => x.path === p && x.kind === k).length / n)]))]));
    for(const p of ["window", "start", "chain", "outside (start + chain)"]){ const Tp = T_.filter(x => p.startsWith("outside") ? x.path !== "window" : x.path === p); if(!Tp.length) continue;
      r[`${p}: takes, enemies alive 0-5 (share)`] = [Tp.length, [0, 1, 2, 3, 4, 5].map(a => r3(Tp.filter(x => x.enemy === a).length / Tp.length))];
      r[`${p}: own alive 0-5 (share)`] = [0, 1, 2, 3, 4, 5].map(a => r3(Tp.filter(x => x.own === a).length / Tp.length));
      r[`${p}: all 10 alive (share)`] = r3(Tp.filter(x => x.own === 5 && x.enemy === 5).length / Tp.length);
      r[`${p}: alive edge own - enemy (mean)`] = r3(Tp.reduce((a, x) => a + x.own - x.enemy, 0) / Tp.length); }
    r["Nexus by path (count)"] = Object.fromEntries(["window", "start", "chain"].map(p => [p, T_.filter(x => x.path === p && x.kind === "nexus").length]));
    return r; };
  const R = {engine: "v56 (js/sim-engine.js, instrumented copy in page memory)", drafts: drafts.length, seeds: SEEDS, all: summ(G), "45+ min games": summ(G.filter(g => g.len_min >= 45)), "under 45 min games": summ(G.filter(g => g.len_min < 45))};
  /* replay check: the instrumented copy must give the same games as the app's engine */
  let same = 0, n = 0; const A = new SIM_ENGINE.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A.run(x, seedOf(gi, i), true), b = S.run(x, seedOf(gi, i), true); n++;
    if(JSON.stringify([a.winner, a.sec, a.kills, a.steps.map(s => [s.t, s.side, s.kind, s.text])]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps.map(s => [s.t, s.side, s.kind, s.text])])) same++; } });
  R["instrumented copy = app engine (games)"] = [same, n];
  const g2 = E.inputs(T, "T1", "TES", {top: "Jayce", jng: "Jarvan IV", mid: "Viktor", bot: "Xayah", sup: "Poppy"}, {top: "K'Sante", jng: "Pantheon", mid: "Syndra", bot: "Kalista", sup: "Seraphine"}).x;
  const o2 = S.run(g2, 3187772510790416, true), t2 = game(o2);
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  R["T1 v TES game 2 (seed 3187772510790416)"] = {winner: o2.winner, sec: o2.sec, kills: o2.kills,
    takes: t2.takes.map(x => `${mmss(x.t)} ${x.side} ${x.text} | ${x.path} (${x.via}) | alive own ${x.own} v enemy ${x.enemy}, all enemies back in ${x.all_back_s} s`)};
  window.M28_RESULT = R;
  return JSON.stringify(R);
})();
