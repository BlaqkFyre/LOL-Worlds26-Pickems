/* m66, the sim side (3 Dec 2026 AEST; Luke: "Player ratings"): the app's rating by role and result in sim games, with the box score
   it reads, as research/pog/m66_ratings_real.py does for real games from 1 Sep. Loaded into a tab of the app served locally (fetch + eval).
   72 Worlds drafts x SEEDS (window.M66_SEEDS, default 50; m60's seeds), default cal. The box score as core.js dataGame builds it
   (vision per minute = vis / minutes); the rating by SIM_ENGINE.pogRating (app) and the within-role percentile (before v50).
   Result in window.M66_RESULT, added to research/model/pog/m66_ratings.json as "sim". */
(async () => {
  const T = SIM_TABLES, E = SIM_ENGINE, SEEDS = window.M66_SEEDS || 50, D = T.cal.default, R5 = ["top", "jng", "mid", "bot", "sup"];
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const pctIn = (q, s) => { if(s <= q[0]) return 0; if(s >= q[q.length - 1]) return 100; let i = 0; while(q[i + 1] < s) i++; const lo = q[i], hi = q[i + 1]; return i + (hi > lo ? (s - lo) / (hi - lo) : 0.5); };
  const S = new E.Sim(T.P, D), B = {};
  for(let gi = 0; gi < drafts.length; gi++){ for(let i = 0; i < SEEDS; i++){ const o = S.run(drafts[gi], seedOf(gi, i), true), mins = o.sec / 60;
      for(const s of ["blue", "red"]) for(const r of R5){ const e = o.ps[s][r], st = {k: e.k, d: e.d, a: e.a, kp: e.kp, dmgS: e.dmgS, csd: e.csd, vpm: e.vis / Math.max(1, mins)};
        const key = `${r} ${s === o.winner ? "won" : "lost"}`, b = B[key] = B[key] || {n: 0, app: [], own: [], box: [0, 0, 0, 0, 0, 0, 0]};
        b.n++; b.app.push(E.pogRating(T, r, st)); b.own.push(pctIn(T.pog.pct[r], E.pogScore(T, st)) / 10); ["k", "d", "a", "kp", "dmgS", "csd", "vpm"].forEach((c, j) => { b.box[j] += st[c]; }); } }
    window.__m66 = `${gi + 1}/${drafts.length}`; await yieldNow(); }
  const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const out = {}; for(const r of R5) for(const res of ["won", "lost"]){ const b = B[`${r} ${res}`];
    out[`${r} ${res}`] = {n: b.n, "app rating mean": r2(mean(b.app)), "within-role mean": r2(mean(b.own)), "app: share under 3 | 5+": [r3(b.app.filter(x => x < 3).length / b.n), r3(b.app.filter(x => x >= 5).length / b.n)],
      "box score mean (k, d, a, kp, dmgS, csd15, vspm)": b.box.map(x => r3(x / b.n))}; }
  window.M66_RESULT = {source: "research/pog/m66_ratings_sim.js (3 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, "by role and result": out};
  window.__m66 = "done"; return "done";
})();
