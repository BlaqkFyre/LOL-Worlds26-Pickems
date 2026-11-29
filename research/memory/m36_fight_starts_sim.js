/* When fights start, against dead players and an open base, sim side (29 Nov 2026 AEST; same reading as m36_fight_starts.py). An engine
   copy in page memory only (js/sim-engine.js is not changed) logs each death [side, time, respawn]; everything else is read from the
   play-by-play: kills grouped into fights under 20 s apart, structures for each side's structures left (T3 by lane, inhibitors down
   300 s, nexus towers down 180 s). 10 s slices from minute 14, at least 20 s after the last kill. v56, 72 Worlds drafts x SEEDS
   (window.M36_SEEDS, default 50; seeds as m22 / m27 / m28). Results copied to research/model/memory/m36_fight_starts_sim.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m36=" + Date.now())).text();
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; const DI = [];");
  rep("respawn[o][v] = tk + deathWait(v, tk);", "respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v]]);", 3);
  rep("capped, steps:", "capped, DI, steps:");
  rep("window.SIM_ENGINE =", "window.M36_ENG =");
  new Function(src)();
  const E = window.M36_ENG, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M36_SEEDS || 50, SL = 10, GAP = 20, FROM = 14 * 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const RANK = {"no lane open": 0, "3 left": 1, "2 left": 2, "0-1 left": 3}, bstate = L => L == null ? "no lane open" : L === 3 ? "3 left" : L === 2 ? "2 left" : "0-1 left";
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const S = new E.Sim(T.P, D), rows = [];
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true);
    const dead = (sd, t) => o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length;
    const mine = {blue: [], red: []}; o.steps.forEach(s => { if(!s.side) return;
      const k = s.kind === "inhib" ? "inhib" : s.kind === "tower" && s.text === "nexus tower" ? "nxt" : s.kind === "tower" && /^T3 /.test(s.text) ? "T3" : null; if(k) mine[s.side].push([s.t, k]); });
    const left = (sd, t) => { const pre = mine[sd].filter(o_ => o_[0] < t); if(!pre.some(o_ => o_[1] === "T3")) return null;
      const inh = pre.some(o_ => o_[1] === "inhib" && t - 300 < o_[0]), nxd = Math.min(2, pre.filter(o_ => o_[1] === "nxt" && t - 180 < o_[0]).length); return (2 - nxd) + (inh ? 0 : 1); };
    const ks = o.steps.filter(s => s.kind === "kill").map(s => [s.t, s.side]); const grp = []; let g_ = -1; ks.forEach((k, j) => { if(j === 0 || k[0] - ks[j - 1][0] > GAP) g_++; grp.push(g_); });
    for(let t = FROM; t + SL <= o.sec; t += SL){
      let lastK = -1e9; for(const k of ks){ if(k[0] < t) lastK = k[0]; else break; }
      if(t - lastK < GAP) continue;
      const db = dead(0, t), dr = dead(1, t), edge = Math.abs(db - dr); let ah = null, bs;
      if(edge){ ah = db < dr ? "blue" : "red"; bs = bstate(left(ah, t)); } else bs = [bstate(left("blue", t)), bstate(left("red", t))].sort((a, b) => RANK[b] - RANK[a])[0];
      const j0 = ks.findIndex(k => k[0] >= t && k[0] < t + SL), start = j0 >= 0; let win = null;
      if(start && ah){ const fk = ks.filter((k, j) => grp[j] === grp[j0]); const nb = fk.filter(k => k[1] === "blue").length, nr = fk.length - nb; win = nb === nr ? null : ((nb > nr ? "blue" : "red") === ah); }
      rows.push([Math.min(edge, 3), bs, start, win]); } } });
  const Tb = {};
  for(const e of [0, 1, 2, 3]) for(const bs of Object.keys(RANK)){ const q = rows.filter(r => r[0] === e && r[1] === bs); if(!q.length) continue;
    const st = q.filter(r => r[2]), w = st.map(r => r[3]).filter(v => v != null);
    Tb[`dead edge ${e < 3 ? e : "3+"}, ${bs}`] = {slices: q.length, "fight starts per 10 s": Math.round(st.length / q.length * 10000) / 10000, "ahead side wins (share of decided)": e && w.length ? Math.round(w.filter(v => v).length / w.length * 1000) / 1000 : null, fights: st.length}; }
  window.M36_RESULT = {engine: "v56 copy in page memory (deaths logged)", drafts: drafts.length, seeds: SEEDS, sim: Tb}; return "done";
})();
