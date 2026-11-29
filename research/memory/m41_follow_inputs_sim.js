/* Why v57's follow-up fights fire at a third of the real rate, sim side (29 Nov 2026 AEST; same cells and inputs as m41_follow_inputs.py).
   An engine copy in page memory only (js/sim-engine.js is not changed) records every slice the follow-up draw reads: dead edge, the ahead
   side's base state, the hazard's chance, whether it fired, and the inputs (seconds until the trailing side is all back, minute, abs lead,
   monster up, buff up, kills in the last 2 min). The draw itself is unchanged (one random number, as the app). v57, 72 Worlds drafts x
   SEEDS (window.M41_SEEDS, default 50; seeds as m22 / m27 / m28). Results copied to research/model/memory/m41_follow_inputs_sim.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m41=" + Date.now())).text();
  const rep = (a, b) => { const n = src.split(a).length - 1; if(n !== 1) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], DI = [], FUR = [];");
  rep("if(rng.random() < sig(fuX(t, st))) return t + rng.uniform(0, FF.slice_s); } return null; };",
      `{ const p_ = sig(fuX(t, st)), f_ = rng.random() < p_;
            FUR.push([st.e, st.bs, p_, f_ ? 1 : 0, st.back, t / 60, Math.min(Math.abs(gd) / 1000, 15), ((nxt.dragon != null && nxt.dragon <= t) || (nxt.baron != null && nxt.baron <= t)) ? 1 : 0,
              (baronUntil[0] > t || baronUntil[1] > t || elderUntil[0] > t || elderUntil[1] > t) ? 1 : 0, Math.log1p(killLog.filter(e_ => e_[0] >= t - 120 && e_[0] < t).length)]);
            if(f_) return t + rng.uniform(0, FF.slice_s); } } return null; };`);
  rep("capped, steps:", "capped, FUR, steps:");
  rep("window.SIM_ENGINE =", "window.M41_ENG =");
  new Function(src)();
  const E = window.M41_ENG, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M41_SEEDS || 50;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  /* the copy must give the app engine's games */
  let same = 0, n = 0; const A = new SIM_ENGINE.Sim(T.P, D), S = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A.run(x, seedOf(gi, i), true), b = S.run(x, seedOf(gi, i), true); n++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  const rows = []; let games = 0;
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), false); games++; o.FUR.forEach(r => rows.push(r)); } });
  const mean = (q, k) => q.reduce((a, r) => a + r[k], 0) / q.length, r4 = v => Math.round(v * 10000) / 10000;
  const R = {engine: "v57 copy in page memory (follow-up slices recorded)", drafts: drafts.length, seeds: SEEDS, "copy = app engine (games)": [same, n], games, "edge 1+ slices per game": Math.round(rows.length / games * 100) / 100};
  for(const e of [1, 2, 3]) for(const bs of ["none", "3", "2", "01"]){ const q = rows.filter(r => r[0] === e && r[1] === bs); if(!q.length) continue;
    R[`edge ${e < 3 ? e : "3+"}, ${bs}`] = {slices: q.length, "per game": r4(q.length / games), "fired rate": r4(mean(q, 3)), "hazard mean": r4(mean(q, 2)), "back s": Math.round(mean(q, 4) * 10) / 10,
      minute: Math.round(mean(q, 5) * 10) / 10, "abs lead k": Math.round(mean(q, 6) * 100) / 100, "monster up": r4(mean(q, 7)), "buff up": r4(mean(q, 8)), "log1p kills 2 min": r4(mean(q, 9))}; }
  window.M41_RESULT = R; return "done";
})();
