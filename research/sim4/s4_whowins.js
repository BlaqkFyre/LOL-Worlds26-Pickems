/* Fixed who-wins test in the app's engine (2 Dec 2026 AEST; research/memory/research-sim-port-plan.md, step 4; Luke: "Yes, step 4").
   research/sim3/s3_test.py part C, in js/sim-engine.js with the tables fitted before 1 Sep (research/local/sim4/sim-tables-research.js),
   the inputs from research/sim4/s4_heldout_inputs.py and the gains from research/sim4/s4_calibrate.js (js_calibration.json):
     every held-out game (321 from 1 Sep, 94 of them Worlds), 1,000 sims each, seeds by game ID (seed_base + j, as s3_test.py);
     blue's win chance = share of sims blue wins, clipped to [0.5/N, 1 - 0.5/N]; scores as s3_test.py who(): log loss, Brier,
     favourite right, calibration bands, v1 and a coin flip beside them, mean gap and correlation with v1; plus, per pair of versions,
     the paired log-loss difference per game (mean and its standard error).
   Versions: v46 settings (every setting since v51 off, gain 1.601), v58 (every setting on but nexus_push, gain 1.487) and v59 (every
   setting on, 3 Dec); gains from window.WW_GAINS (s4_calibrate.js), else the 2 Dec values for v46 and v58.
   Runs in a tab of the app served locally, yielding between games; progress in window.__ww, result in window.__wwResult (copied by
   hand to research/model/sim4/whowins_fixed.json). The app's own SIM_TABLES are put back at the end. */
(async () => {
  const APP = window.SIM_TABLES, N = window.WW_N || 1000;
  const src = await (await fetch("research/local/sim4/sim-tables-research.js?t=" + Date.now())).text();
  const H = await (await fetch("research/local/sim4/heldout_inputs.json?t=" + Date.now())).json();
  new Function(src)(); const T = window.SIM_TABLES; window.SIM_TABLES = APP;
  const OFF = {game_memory: "off", kill_credit: "off", opening: "off", event_gap: "off", push_chain: "off", fight_window: "off", structure_rules: "off",
               fight_follow: "off", open_window: "off", open_fights: "off", take_rules: "off", nexus_push: "off"};
  const GN = window.WW_GAINS || {v46: 1.601, v58: 1.487}, VERS = {v46: [OFF, GN.v46], v58: [{nexus_push: "off"}, GN.v58], ...(GN.v59 ? {v59: [{}, GN.v59]} : {})}, G = H.games, test = H.test, P = {};
  const t0 = performance.now();
  for(const [v, [off, gain]] of Object.entries(VERS)){
    const cal = Object.assign({}, T.cal.default, off, {gain}); P[v] = {};
    window.SIM_TABLES = T; const S = new SIM_ENGINE.Sim(T.P, cal); window.SIM_TABLES = APP;
    for(let i = 0; i < test.length; i++){
      const g = test[i], x = G[g].x, sb = G[g].seed_base; let b = 0;
      window.SIM_TABLES = T; try { for(let j = 0; j < N; j++) b += S.run(x, sb + j, false).winner === "blue"; } finally { window.SIM_TABLES = APP; }
      P[v][g] = Math.min(1 - 0.5 / N, Math.max(0.5 / N, b / N));
      window.__ww = `${v} ${i + 1}/${test.length}, ${Math.round((performance.now() - t0) / 1000)} s`;
      if(i % 4 === 3) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });   /* a yield hidden tabs don't throttle */
    }
  }
  const r4 = x => Math.round(x * 1e4) / 1e4, r3 = x => Math.round(x * 1e3) / 1e3;
  const ll = (q, y) => -(y * Math.log(q) + (1 - y) * Math.log(1 - q));
  const f = (q, y) => ({logloss: r4(q.reduce((s, p, i) => s + ll(p, y[i]), 0) / q.length), brier: r4(q.reduce((s, p, i) => s + (p - y[i]) ** 2, 0) / q.length),
                        fav: r3(q.filter((p, i) => (p > 0.5) === (y[i] === 1)).length / q.length)});
  const corr = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n; let c = 0, va = 0, vb = 0;
    for(let i = 0; i < n; i++){ c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };
  const who = (gids, v) => { const y = gids.map(g => G[g].y), p = gids.map(g => P[v][g]), pv = gids.map(g => G[g].p_v1), bands = {};
    p.forEach((q, i) => { const k = Math.max(0, Math.min(9, Math.ceil(q * 10 - 1e-9) - 1)),   /* (k/10, (k+1)/10], right-closed as pd.cut */ key = `(${k / 10}, ${(k + 1) / 10}]`; (bands[key] = bands[key] || {n: 0, said: 0, won: 0}); bands[key].n++; bands[key].said += q; bands[key].won += y[i]; });
    Object.values(bands).forEach(b => { b.said = r3(b.said / b.n); b.won = r3(b.won / b.n); });
    return {n: gids.length, sim: f(p, y), v1: f(pv, y), coin: f(p.map(() => 0.5), y), mean_abs_gap_to_v1: r4(p.reduce((s, q, i) => s + Math.abs(q - pv[i]), 0) / p.length),
            corr_with_v1: r3(corr(p, pv)), bands}; };
  const pair = (gids, a, b) => { const d = gids.map(g => ll(P[b][g], G[g].y) - ll(P[a][g], G[g].y)), n = d.length, m = d.reduce((s, x) => s + x, 0) / n,
    sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)); return {[`${b} minus ${a}, mean log loss per game`]: r4(m), [`${b} minus ${a}, standard error (paired, by game)`]: r4(sd / Math.sqrt(n)),
    [`${b} v ${a}, mean abs gap in blue win chance`]: r4(gids.reduce((s, g) => s + Math.abs(P[b][g] - P[a][g]), 0) / n)}; };
  const sets = {"from 1 Sep (all held-out)": test, "Worlds": test.filter(g => G[g].league === "WLDs"), "from 1 Sep, not Worlds": test.filter(g => G[g].league !== "WLDs")};
  const R = {source: "research/sim4/s4_whowins.js (2 Dec 2026 AEST)", tables_cutoff: T.cutoff, sims_per_game: N, seconds: Math.round((performance.now() - t0) / 1000),
             versions: Object.fromEntries(Object.entries(VERS).map(([v, [off, gain]]) => [v, {settings_off: Object.keys(off), gain}])),
             scores: Object.fromEntries(Object.entries(sets).map(([k, gids]) => [k, Object.fromEntries(Object.keys(VERS).map(v => [v, who(gids, v)]))])),
             paired: Object.fromEntries(Object.entries(sets).map(([k, gids]) => [k, Object.assign(pair(gids, "v46", "v58"), VERS.v59 ? pair(gids, "v58", "v59") : {})])),
             per_game: Object.fromEntries(test.map(g => [g, {league: G[g].league, day: G[g].day, y: G[g].y, p_v1: G[g].p_v1, ...Object.fromEntries(Object.keys(VERS).map(v => [v, P[v][g]]))}]))};
  window.__wwResult = R; return "done";
})();
