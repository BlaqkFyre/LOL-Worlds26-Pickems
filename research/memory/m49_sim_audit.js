/* Sim pass: rule checks and objectives (29 Nov 2026 AEST; Luke: "also do a pass on the sim, are games actually performing the way the sim
   is meant to, are there bugs or things not working"). The app's engine (v57) read through a copy in page memory that only also returns
   its death log with the victim's role ([side, time, respawn, role]; checked = the app engine). 72 Worlds drafts x SEEDS
   (window.M49_SEEDS, default 50; seeds as m22 / m27 / m28), play-by-play on. Counts every break of what the sim is meant to do:
     order       play-by-play in time order; one Nexus, last, by the winner, at the game's length; nothing after it
     players     a kill by a player who is dead at that second; a player killed while already dead; an assist by a player dead from
                 before the fight (players killed earlier in the same fight may assist, by design); a kill with no killer or victim
     box score   each side's kills = its players' kills; deaths = the other side's kills; kill participation over 1; NaN anywhere
     monsters    a dragon before 5:00 or under 5 min after the last; an Elder before a soul or under 6 min apart; void grubs before 8:00 or
                 twice; a Herald before 15:00 or twice; Baron before 20:00 or under 6 min apart; more than 4 elemental dragons for a side
                 before a soul; a second soul; a monster or structure taken by a side with nobody alive
     towers      a lane's towers out of tier order (T1, T2, T3), more than 3 in a lane, an inhibitor before the lane's T3 (m27's
                 checks for the base, beyond 1 s rounding)
     cap         games that reach the time cap
   plus objectives per game (both teams) against real (m49_objectives.json). Results copied to research/model/memory/m49_sim_audit.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m49=" + Date.now())).text();
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("DI.push([o, tk, respawn[o][v]]);", "DI.push([o, tk, respawn[o][v], v]);", 3);
  rep("capped, steps:", "capped, DI, steps:"); rep("window.SIM_ENGINE =", "window.M49_ENG =");
  new Function(src)();
  const E = window.M49_ENG, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M49_SEEDS || 50, MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const SI = {blue: 0, red: 1}, RK = ["top", "jng", "mid", "bot", "sup"];
  const C = {}, EX = {}; const bump = (k, ex) => { C[k] = (C[k] || 0) + 1; if(ex && (!EX[k] || EX[k].length < 3)) (EX[k] = EX[k] || []).push(ex); };
  const OBJ = {dragons: 0, elders: 0, barons: 0, heralds: 0, grubs: 0, towers: 0, inhibitors: 0, soul: 0, elder: 0, baron2: 0}; let games = 0, capped = 0;
  const lane = txt => (txt.match(/(TOP|MID|BOT)/) || [])[1];
  /* same check on the app engine: the copy must give its games */
  let same = 0, nn = 0; const A = new SIM_ENGINE.Sim(T.P, D), S = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A.run(x, seedOf(gi, i), true), b = S.run(x, seedOf(gi, i), true); nn++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const seed = seedOf(gi, i), o = S.run(x, seed, true); games++; const id = {gi, seed}; if(o.capped) capped++;
    const st = o.steps;
    for(let j = 1; j < st.length; j++) if(st[j].t < st[j - 1].t) { bump("order: play-by-play out of time order", id); break; }
    const nx = st.filter(s => s.kind === "nexus");
    if(nx.length !== 1) bump("order: Nexus count not 1", Object.assign({n: nx.length}, id));
    else { if(nx[0].side !== o.winner) bump("order: Nexus by the loser", id); if(st.some(s => s.t > nx[0].t)) bump("order: event after the Nexus", Object.assign({k: st.find(s => s.t > nx[0].t).kind}, id)); if(Math.abs(nx[0].t - o.sec) > 1) bump("order: Nexus time != game length", id); }
    const deadAt = (sd, role, t, excl) => o.DI.some(d => d !== excl && d[0] === sd && d[3] === role && d[1] < t && t < d[2]);
    st.filter(s => s.kind === "kill").forEach(s => { const sd = SI[s.side], od = 1 - sd;
      if(s.k == null || s.v == null) { bump("players: kill without killer or victim", id); return; }
      if(deadAt(sd, s.k, s.t + 0.999)) bump("players: kill by a dead player", Object.assign({t: s.t, k: RK[s.k]}, id));
      const own = o.DI.find(d => d[0] === od && d[3] === s.v && Math.floor(d[1]) === s.t); if(deadAt(od, s.v, s.t, own)) bump("players: player killed while dead", Object.assign({t: s.t, v: RK[s.v]}, id));
      const fs = st.filter(q => q.kind === "kill" && q.f === s.f), t0 = Math.min(...fs.map(q => q.t));
      (s.ast || []).forEach(a => { if(o.DI.some(d => d[0] === sd && d[3] === a && d[1] < t0 - 1 && s.t < d[2])) bump("players: assist by a player dead from before the fight", Object.assign({t: s.t, a: RK[a]}, id)); }); });
    for(const [sd, sn] of [[0, "blue"], [1, "red"]]){ const ps = RK.map(r => o.ps[sn][r]);
      if(ps.reduce((a, p) => a + p.k, 0) !== o.kills[sd]) bump("box score: kills != players' kills", id);
      if(ps.reduce((a, p) => a + p.d, 0) !== o.kills[1 - sd]) bump("box score: deaths != the other side's kills", id);
      if(ps.some(p => p.kp > 1.0001)) bump("box score: kill participation over 1", id);
      if(ps.some(p => Object.values(p).some(v => typeof v === "number" && !isFinite(v)))) bump("box score: NaN", id); }
    if(Object.values(o.gd || {}).some(v => v != null && !isFinite(v))) bump("gold: NaN in the lead", id);
    /* monsters */
    const ev = k => st.filter(s => s.kind === k);
    const dr = ev("dragon"), el = ev("elder"), ba = ev("baron"), gr = ev("grubs"), he = ev("herald"), so = ev("soul");
    if(dr.length && dr[0].t < 300) bump("monsters: dragon before 5:00", id);
    const all = [...dr, ...el].sort((a, b) => a.t - b.t); for(let j = 1; j < all.length; j++){ const gap = all[j].t - all[j - 1].t, need = all[j - 1].kind === "elder" || so.some(s => s.t <= all[j - 1].t) ? 360 : 300; if(gap < need - 1) bump("monsters: dragon / Elder respawn too soon", Object.assign({t: all[j].t, gap}, id)); }
    if(el.length && (!so.length || el[0].t < so[0].t)) bump("monsters: Elder before a soul", id);
    if(so.length > 1) bump("monsters: second soul", id);
    for(const sn of ["blue", "red"]) if(dr.filter(s => s.side === sn && (!so.length || s.t <= so[0].t)).length > 4) bump("monsters: more than 4 dragons for a side before soul", id);
    if(gr.length && gr[0].t < 480) bump("monsters: grubs before 8:00", id); if(gr.length > 1) bump("monsters: grubs twice", id);
    if(he.length && he[0].t < 900) bump("monsters: Herald before 15:00", id); if(he.length > 1) bump("monsters: Herald twice", id);
    if(ba.length && ba[0].t < 1200) bump("monsters: Baron before 20:00", id); for(let j = 1; j < ba.length; j++) if(ba[j].t - ba[j - 1].t < 359) bump("monsters: Baron respawn too soon", id);
    st.filter(s => ["dragon", "elder", "baron", "grubs", "herald", "tower", "inhib", "nexus"].includes(s.kind) && s.side).forEach(s => { const sd = SI[s.side]; const deadN = new Set(o.DI.filter(d => d[0] === sd && d[1] < s.t && s.t < d[2]).map(d => d[3])).size; if(deadN >= 5) bump(`taken with nobody alive: ${s.kind}`, Object.assign({t: s.t}, id)); });
    /* towers */
    const tw = {blue: {TOP: [], MID: [], BOT: []}, red: {TOP: [], MID: [], BOT: []}};
    st.filter(s => s.kind === "tower" && /^T[123] /.test(s.text)).forEach(s => tw[s.side][lane(s.text)].push(+s.text[1]));
    for(const sn of ["blue", "red"]) for(const L of ["TOP", "MID", "BOT"]){ const a = tw[sn][L]; if(a.length > 3) bump("towers: more than 3 in a lane", id); if(a.some((v, j) => v !== j + 1)) bump("towers: out of tier order", Object.assign({lane: L, order: a.join("")}, id)); }
    st.filter(s => s.kind === "inhib").forEach(s => { const L = lane(s.text), before = tw[s.side][L]; const t3 = st.find(q => q.kind === "tower" && q.side === s.side && q.text === "T3 " + L); if(!t3 || t3.t > s.t + 1) bump("towers: inhibitor before its T3", id); });
    OBJ.dragons += dr.length; OBJ.elders += el.length; OBJ.barons += ba.length; OBJ.heralds += he.length; OBJ.grubs += (o.grubs[0] || 0) + (o.grubs[1] || 0);   /* both sides' grubs (the play-by-play logs only the taker's) */
    OBJ.towers += o.towers[0] + o.towers[1]; OBJ.inhibitors += o.inhibs[0] + o.inhibs[1]; OBJ.soul += so.length > 0; OBJ.elder += el.length > 0; OBJ.baron2 += ba.length >= 2; } });
  const r3 = v => Math.round(v * 1000) / 1000;
  window.M49_RESULT = {engine: "v57 (copy in page memory; = app engine)", drafts: drafts.length, seeds: SEEDS, games, "copy = app engine (games)": [same, nn], "capped games": capped,
    "rule breaks (count)": C, "examples (up to 3 each)": EX,
    "objectives per game (both teams)": {dragons: r3(OBJ.dragons / games), elders: r3(OBJ.elders / games), barons: r3(OBJ.barons / games), heralds: r3(OBJ.heralds / games), "void grubs": r3(OBJ.grubs / games),
      towers: r3(OBJ.towers / games), inhibitors: r3(OBJ.inhibitors / games), "games with a soul": r3(OBJ.soul / games), "games with an elder": r3(OBJ.elder / games), "games with 2+ Barons": r3(OBJ.baron2 / games)}};
  return "done";
})();
