/* Kill shape, sim side (29 Nov 2026 AEST; same measures as m44_kill_shape.py, from each game's box score). The app's engine (v57), 72
   Worlds drafts x SEEDS (window.M44_SEEDS, default 50; seeds as m22 / m27 / m28), quiet runs (the box score is in every run).
   Results copied to research/model/memory/m44_kill_shape_sim.json. */
(() => {
  const E = SIM_ENGINE, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M44_SEEDS || 50, RK = ["top", "jng", "mid", "bot", "sup"];
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return r3(a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)); }); };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const S = new E.Sim(T.P, D), G = [];
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), false); const ws = o.winner, ls = ws === "blue" ? "red" : "blue";
    const kw = o.kills[ws === "blue" ? 0 : 1], kl = o.kills[ws === "blue" ? 1 : 0]; G.push({kw, kl, W: RK.map(r => o.ps[ws][r]), L: RK.map(r => o.ps[ls][r])}); } });
  const tot = G.map(g => g.kw + g.kl), mg = G.map(g => g.kw - g.kl), n = G.length, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const R = {engine: "app SIM_ENGINE (v57)", drafts: drafts.length, seeds: SEEDS, games: n, "kills per game (10/25/50/75/90%)": qq(tot), "kills per game (mean)": r3(mean(tot)),
    "games with 15 or fewer kills": r3(tot.filter(v => v <= 15).length / n), "games with 40 or more kills": r3(tot.filter(v => v >= 40).length / n),
    "kill margin (10/25/50/75/90%)": qq(mg.map(Math.abs)), "loser kills (10/25/50/75/90%)": qq(G.map(g => g.kl)), "winner kills (10/25/50/75/90%)": qq(G.map(g => g.kw)),
    "games with the loser on 3 kills or fewer": r3(G.filter(g => g.kl <= 3).length / n), "games with the loser on 1 kill or fewer": r3(G.filter(g => g.kl <= 1).length / n),
    "games won by 15+ kills": r3(mg.filter(v => v >= 15).length / n), "winner's share of kills (mean)": r3(mean(G.map(g => g.kw / Math.max(1, g.kw + g.kl)))),
    "games the loser had more kills": r3(G.filter(g => g.kl > g.kw).length / n)};
  for(const [who, nm, tk] of [["W", "winners", "kw"], ["L", "losers", "kl"]]){
    const Q = G.filter(g => g[tk] > 0), dk = g => g[who].reduce((a, p) => a + p.d, 0);
    R[`kill share by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(Q.reduce((a, g) => a + g[who][i].k, 0) / Q.reduce((a, g) => a + g[tk], 0))]));
    R[`kill participation by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(mean(Q.map(g => (g[who][i].k + g[who][i].a) / g[tk])))]));
    R[`death share by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(Q.reduce((a, g) => a + g[who][i].d, 0) / Q.reduce((a, g) => a + dk(g), 0))]));
    R[`assists per team kill, ${nm}`] = r3(Q.reduce((a, g) => a + g[who].reduce((x, p) => x + p.a, 0), 0) / Q.reduce((a, g) => a + g[tk], 0)); }
  for(const [lo, hi, nm] of [[0, 20, "20 or fewer"], [21, 34, "21-34"], [35, 999, "35 or more"]]){
    const Q = G.filter(g => g.kw + g.kl >= lo && g.kw + g.kl <= hi); const rows = Q.flatMap(g => [["W", g.kw], ["L", g.kl]].filter(([, k]) => k > 0).map(([w, k]) => g[w].map(p => (p.k + p.a) / k)));
    if(Q.length) R[`kill participation by role, games with ${nm} kills (both teams)`] = {games: Q.length, ...Object.fromEntries(RK.map((r, i) => [r, r3(mean(rows.map(x => x[i])))]))}; }
  window.M44_RESULT = R; return JSON.stringify(R);
})();
