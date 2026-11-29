/* Kill shape, step 1, sim side (29 Nov 2026 AEST; same reading as m45_fight_rate.py): fights = kills under 20 s apart in the play-by-play;
   cells by game length x game minute, and by the absolute gold lead at the fight's minute (the game record's gd by minute).
   The app's engine (v57), 72 Worlds drafts x SEEDS (window.M45_SEEDS, default 50; seeds as m22 / m27 / m28).
   Results copied to research/model/memory/m45_fight_rate_sim.json. */
(() => {
  const E = SIM_ENGINE, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M45_SEEDS || 50, MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const LEN = [[0, 28, "under 28"], [28, 33, "28-33"], [33, 38, "33-38"], [38, 45, "38-45"], [45, 999, "45+"]];
  const MIN = [[0, 14, "0-14"], [14, 20, "14-20"], [20, 25, "20-25"], [25, 30, "25-30"], [30, 35, "30-35"], [35, 999, "35+"]];
  const LEAD = [[0, 2, "0-2k"], [2, 5, "2-5k"], [5, 10, "5-10k"], [10, 999, "10k+"]];
  const band = (B, v) => B.find(([lo, hi]) => lo <= v && v < hi)[2];
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const S = new E.Sim(T.P, D), cell = {}, lead = {}, expo = {};
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true), glen = o.sec / 60, lb = band(LEN, glen);
    for(const [lo, hi, mn] of MIN){ const c = cell[lb + " | " + mn] = cell[lb + " | " + mn] || [0, 0, 0, 0, 0]; c[0] += Math.max(0, Math.min(glen, hi) - lo); }
    for(let mm = 0; mm < Math.floor(glen); mm++){ const v = o.gd[mm]; if(v == null || v !== v) continue; const b = band(LEAD, Math.abs(v) / 1000); expo[b] = (expo[b] || 0) + 1; }
    const kt = o.steps.filter(s => s.kind === "kill").map(s => s.t); let f = null; const fs = [];
    kt.forEach(t => { if(!f || t - f.last > 20){ f = {t0: t, last: t, n: 0}; fs.push(f); } f.last = t; f.n++; });
    fs.forEach(f => { const m = f.t0 / 60, c = cell[lb + " | " + band(MIN, m)]; c[1]++; c[2] += f.n; c[3] += f.n === 1; c[4] += f.n >= 5;
      const v = o.gd[Math.floor(m)]; if(v != null && v === v){ const z = lead[band(LEAD, Math.abs(v) / 1000)] = lead[band(LEAD, Math.abs(v) / 1000)] || [0, 0, 0]; z[0]++; z[1] += f.n; z[2] += f.n === 1; } }); } });
  const r = (v, d) => Math.round(v * d) / d, R = {engine: "app SIM_ENGINE (v57)", drafts: drafts.length, seeds: SEEDS, games: drafts.length * SEEDS, "by game length x minute": {}, "by gold lead": {}};
  Object.keys(cell).sort().forEach(k => { const c = cell[k]; if(c[0] < 1) return; R["by game length x minute"][k] = {"game-minutes": Math.round(c[0]), "fights per minute": r(c[1] / c[0], 1000), "kills per minute": r(c[2] / c[0], 1000),
    "kills per fight": c[1] ? r(c[2] / c[1], 100) : null, "1-kill share": c[1] ? r(c[3] / c[1], 1000) : null, "5+ kill share": c[1] ? r(c[4] / c[1], 1000) : null}; });
  Object.keys(lead).forEach(b => { const z = lead[b]; R["by gold lead"][b] = {"game-minutes": expo[b] || 0, "fights per minute": r(z[0] / Math.max(1, expo[b] || 0), 1000), "kills per fight": r(z[1] / z[0], 100), "1-kill share": r(z[2] / z[0], 1000)}; });
  window.M45_RESULT = R; return JSON.stringify(R);
})();
