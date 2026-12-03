/* Strength gain for the JS who-wins test (2 Dec 2026 AEST; research/memory/research-sim-port-plan.md, step 3; Luke: "Yes, step 3").
   research/sim3/s3_test.py step B, in the app's engine (js/sim-engine.js) with the tables fitted before 1 Sep
   (research/local/sim4/sim-tables-research.js) and the inputs from research/sim4/s4_heldout_inputs.py:
     8 rounds; each plays the 300 calibration games 24 times (seeds by place, as s3_test.py: 10,000,000 x (round + 1) + 1,000 x i + j),
     fits blue win on v1's z (logistic), and sets gain = gain / max(0.3, slope)^0.8 for the next round; the gain used in round 8 is the
     result (s3_test.py stops before its last update). fight_eps stays 1.0 (s3_test.py step A, fitted on real fights, not on the sim).
     With lane-level play on there is no lane_k / lane_mu to tune (s3_test.py skips them).
   Versions: "v46" = every setting since v51 off (must give the 13 Nov round-by-round history exactly: ek.zip ek/w_fp_fdt), "v58" =
   every setting since v51 on but the v59 Nexus push (nexus_push "off"), "v59" = every setting on with push_kills "v1" (the app v59-v60),
   "v61" = every setting on (3 Dec: push_kills "v2", the MU(0) fix). window.CAL_VERS (a list of names) runs a subset. Pasted into a tab of the app served locally; returns the history (saved by hand to
   research/model/sim4/js_calibration.json). The app's own SIM_TABLES are put back at the end. */
(async () => {
  const APP = window.SIM_TABLES;
  const src = await (await fetch("research/local/sim4/sim-tables-research.js?t=" + Date.now())).text();
  const H = await (await fetch("research/local/sim4/heldout_inputs.json?t=" + Date.now())).json();
  new Function(src)(); const T = window.SIM_TABLES;
  try {
    const OFF = {game_memory: "off", kill_credit: "off", opening: "off", event_gap: "off", push_chain: "off", fight_window: "off", structure_rules: "off",
                 fight_follow: "off", open_window: "off", open_fights: "off", take_rules: "off", nexus_push: "off", fp_alive: "off", push_assists: "off", vision: "off"};
    const V64OFF = {fp_alive: "off", push_assists: "off", vision: "off"}, ALL = {v46: OFF, v58: {nexus_push: "off", ...V64OFF}, v59: {push_kills: "v1", ...V64OFF}, v61: {...V64OFF}, v64: {}}, VERS = window.CAL_VERS ? Object.fromEntries(window.CAL_VERS.map(v => [v, ALL[v]])) : ALL, tr = H.train300, G = H.games;
    const slope = (z, y) => { let b0 = 0, b1 = 0;   /* logistic fit, Newton, ridge 1e-6 (as s3_test.py logit_slope) */
      for(let it = 0; it < 30; it++){ let g0 = 0, g1 = 0, h00 = 1e-6, h01 = 0, h11 = 1e-6;
        for(let i = 0; i < z.length; i++){ const p = 1 / (1 + Math.exp(-(b0 + b1 * z[i]))), w = p * (1 - p); g0 += y[i] - p; g1 += (y[i] - p) * z[i]; h00 += w; h01 += w * z[i]; h11 += w * z[i] * z[i]; }
        const det = h00 * h11 - h01 * h01; b0 += (h11 * g0 - h01 * g1) / det; b1 += (h00 * g1 - h01 * g0) / det; }
      return [b0, b1]; };
    const R = {source: "research/sim4/s4_calibrate.js (2 Dec 2026 AEST)", tables_cutoff: T.cutoff, games: tr.length, sims_per_game: 24, rounds: 8, versions: {}};
    for(const [v, off] of Object.entries(VERS)){
      const cal = Object.assign({}, T.cal.default, off, {gain: 1.0}), hist = [], t0 = performance.now();
      for(let it = 0; it < 8; it++){
        const S = new SIM_ENGINE.Sim(T.P, cal), z = [], y = [];
        tr.forEach((g, i) => { for(let j = 0; j < 24; j++){ const o = S.run(G[g].x, 10000000 * (it + 1) + 1000 * i + j, false); z.push(G[g].x.z); y.push(o.winner === "blue" ? 1 : 0); } });
        const b = slope(z, y); hist.push({iter: it, gain: cal.gain, win_slope_on_v1: Math.round(b[1] * 1000) / 1000, win_intercept: Math.round(b[0] * 1000) / 1000});
        if(it === 7) break;
        cal.gain = Math.round(cal.gain / Math.pow(Math.max(0.3, b[1]), 0.8) * 1000) / 1000;
      }
      R.versions[v] = {settings_off: Object.keys(off), gain: cal.gain, history: hist, seconds: Math.round((performance.now() - t0) / 1000)};
    }
    return R;
  } finally { window.SIM_TABLES = APP; }
})();
