/* Walk-forward who-wins test in the app's engine (2 Dec 2026 AEST; research/memory/research-sim-port-plan.md, step 5, option B;
   Luke: "B: memory every 4 wks"). For each of the 11 weeks from 1 Sep (as research/sim3/s3_walkforward.py):
     tables   research/local/sim4/wf/<week>/sim-tables.js (s4_research_tables.py --week: P fitted before the week, memory blocks at the
              latest of 1 Sep / 29 Sep / 27 Oct on or before it)
     inputs   research/local/sim4/wf/<week>/inputs.json (s4_heldout_inputs.py --week: that week's games, the 300 calibration games)
     gain     refitted each week and version as research/sim4/s4_calibrate.js (s3_test.py step B: 8 rounds x 300 games x 24 sims)
     test     that week's games, 1,000 sims each, seeds by game ID; chance clipped to [0.5/N, 1 - 0.5/N]
   Versions: v46 settings (every setting since v51 off), v58 (every setting on but nexus_push), v59 (every setting on with push_kills "v1";
   3 Dec) and v61 (every setting on: push_kills "v2"). window.WF_VERS (a list) plays a subset; window.WF_PRIOR (a saved per_game) fills the
   versions not played (same seeds and tables, so the same numbers as playing them again). All weeks' per-game chances are scored together
   (log loss, Brier, favourite) for games from 1 Sep, Worlds and the Worlds knockouts (from 3 Nov), with v1, and v58 minus v46 per game.
   Runs in a tab of the app served locally, yielding between games; progress in window.__wf, result in window.__wfResult.
   The app's own SIM_TABLES are put back after every step. */
(async () => {
  const APP = window.SIM_TABLES, N = window.WF_N || 1000, t0 = performance.now();
  const WEEKS = window.WF_WEEKS || ["2026-09-01",   /* window.WF_WEEKS: a subset (the parts' per-game rows are merged for scoring) */ "2026-09-08", "2026-09-15", "2026-09-22", "2026-09-29", "2026-10-06", "2026-10-13", "2026-10-20", "2026-10-27", "2026-11-03", "2026-11-10"];
  const OFF = {game_memory: "off", kill_credit: "off", opening: "off", event_gap: "off", push_chain: "off", fight_window: "off", structure_rules: "off",
               fight_follow: "off", open_window: "off", open_fights: "off", take_rules: "off", nexus_push: "off", fp_alive: "off", push_assists: "off", vision: "off"};
  const V64OFF = {fp_alive: "off", push_assists: "off", vision: "off"}, ALLV = {v46: OFF, v58: {nexus_push: "off", ...V64OFF}, v59: {push_kills: "v1", ...V64OFF}, v61: {...V64OFF}, v64: {}}, PLAY = window.WF_VERS || Object.keys(ALLV), PRIOR = window.WF_PRIOR || null;
  const VERS = Object.fromEntries(Object.keys(ALLV).filter(v => PLAY.includes(v) || (PRIOR && Object.values(PRIOR)[0][v] != null)).map(v => [v, ALLV[v]]));
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const slope = (z, y) => { let b0 = 0, b1 = 0;
    for(let it = 0; it < 30; it++){ let g0 = 0, g1 = 0, h00 = 1e-6, h01 = 0, h11 = 1e-6;
      for(let i = 0; i < z.length; i++){ const p = 1 / (1 + Math.exp(-(b0 + b1 * z[i]))), w = p * (1 - p); g0 += y[i] - p; g1 += (y[i] - p) * z[i]; h00 += w; h01 += w * z[i]; h11 += w * z[i] * z[i]; }
      const det = h00 * h11 - h01 * h01; b0 += (h11 * g0 - h01 * g1) / det; b1 += (h00 * g1 - h01 * g0) / det; }
    return [b0, b1]; };
  const PRED = {}, CAL = {}, ROWS = {};
  for(const wk of WEEKS){
    const src = await (await fetch(`research/local/sim4/wf/${wk}/sim-tables.js?t=` + Date.now())).text();
    const H = await (await fetch(`research/local/sim4/wf/${wk}/inputs.json?t=` + Date.now())).json();
    new Function(src)(); const T = window.SIM_TABLES; window.SIM_TABLES = APP; const G = H.games;
    const play = (S, x, seed) => { window.SIM_TABLES = T; try { return S.run(x, seed, false).winner === "blue" ? 1 : 0; } finally { window.SIM_TABLES = APP; } };
    CAL[wk] = {memory_cutoff: T.memory_cutoff};
    for(const [v, off] of Object.entries(VERS)){ if(!PLAY.includes(v)) continue;
      const cal = Object.assign({}, T.cal.default, off, {gain: 1.0}), hist = [];
      for(let it = 0; it < 8; it++){
        window.SIM_TABLES = T; const S = new SIM_ENGINE.Sim(T.P, cal); window.SIM_TABLES = APP; const z = [], y = [];
        for(let i = 0; i < H.train300.length; i++){ const g = H.train300[i];
          for(let j = 0; j < 24; j++){ z.push(G[g].x.z); y.push(play(S, G[g].x, 10000000 * (it + 1) + 1000 * i + j)); }
          if(i % 25 === 24){ window.__wf = `${wk} ${v} calibration round ${it + 1}/8, ${Math.round((performance.now() - t0) / 1000)} s`; await yieldNow(); } }
        const b = slope(z, y); hist.push([it, cal.gain, Math.round(b[1] * 1000) / 1000]);
        if(it === 7) break;
        cal.gain = Math.round(cal.gain / Math.pow(Math.max(0.3, b[1]), 0.8) * 1000) / 1000;
      }
      CAL[wk][v] = {gain: cal.gain, history: hist};
      window.SIM_TABLES = T; const S = new SIM_ENGINE.Sim(T.P, cal); window.SIM_TABLES = APP;
      for(let i = 0; i < H.test.length; i++){ const g = H.test[i]; let b = 0;
        for(let j = 0; j < N; j++) b += play(S, G[g].x, G[g].seed_base + j);
        (PRED[g] = PRED[g] || {})[v] = Math.min(1 - 0.5 / N, Math.max(0.5 / N, b / N));
        ROWS[g] = {week: wk, league: G[g].league, day: G[g].day, y: G[g].y, p_v1: G[g].p_v1};
        window.__wf = `${wk} ${v} test ${i + 1}/${H.test.length}, ${Math.round((performance.now() - t0) / 1000)} s`; if(i % 2 === 1) await yieldNow(); }
    }
  }
  const r4 = x => Math.round(x * 1e4) / 1e4, r3 = x => Math.round(x * 1e3) / 1e3, ll = (q, y) => -(y * Math.log(q) + (1 - y) * Math.log(1 - q));
  const f = (q, y) => ({n: q.length, logloss: r4(q.reduce((s, p, i) => s + ll(Math.min(1 - 1e-6, Math.max(1e-6, p)), y[i]), 0) / q.length),
                        brier: r4(q.reduce((s, p, i) => s + (p - y[i]) ** 2, 0) / q.length), fav: r3(q.filter((p, i) => (p > 0.5) === (y[i] === 1)).length / q.length)});
  if(PRIOR) for(const g of Object.keys(ROWS)) for(const v of Object.keys(VERS)) if(!PLAY.includes(v)) PRED[g][v] = PRIOR[g][v];
  const gids = Object.keys(ROWS), sets = {"from 1 Sep": gids, "Worlds": gids.filter(g => ROWS[g].league === "WLDs"),
    "Worlds knockouts (from 3 Nov)": gids.filter(g => ROWS[g].league === "WLDs" && ROWS[g].day >= "2026-11-03"), "from 1 Sep, not Worlds": gids.filter(g => ROWS[g].league !== "WLDs")};
  const scores = {}, paired = {};
  for(const [k, gs] of Object.entries(sets)){ const y = gs.map(g => ROWS[g].y);
    scores[k] = {v1: f(gs.map(g => ROWS[g].p_v1), y), ...Object.fromEntries(Object.keys(VERS).map(v => [v, f(gs.map(g => PRED[g][v]), y)]))};
    const pr = (a, b) => { const d = gs.map(g => ll(PRED[g][b], ROWS[g].y) - ll(PRED[g][a], ROWS[g].y)), n = d.length, m = d.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1));
      return {[`${b} minus ${a}, mean log loss per game`]: r4(m), [`${b} minus ${a}, standard error`]: r4(sd / Math.sqrt(n))}; };
    paired[k] = Object.assign({}, VERS.v46 && VERS.v58 ? pr("v46", "v58") : {}, VERS.v58 && VERS.v59 ? pr("v58", "v59") : {}, VERS.v59 && VERS.v61 ? pr("v59", "v61") : {}, VERS.v61 && VERS.v64 ? pr("v61", "v64") : {}); }
  window.__wfResult = {source: "research/sim4/s4_walkforward.js (2 Dec 2026 AEST)", sims_per_game: N, seconds: Math.round((performance.now() - t0) / 1000),
    played: PLAY, weeks: CAL, scores, paired, per_game: Object.fromEntries(gids.map(g => [g, {...ROWS[g], ...PRED[g]}]))};
  window.__wf = "done"; return "done";
})();
