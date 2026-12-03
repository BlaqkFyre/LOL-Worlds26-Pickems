/* m68, the sim side (3 Dec 2026 AEST; Luke: "Keep A, fix sim ADCs"): assists in sim kills by minute band, as
   research/pog/m68_assists_real.py does for real timelines. Loaded into a tab of the app served locally (fetch + eval).
   72 Worlds drafts x SEEDS (window.M68_SEEDS, default 50; m60's seeds), default cal. Every kill step (k, v, ast) by band: kills, assists
   per kill, no-assist share, each role's involvement (killer or assist) per team kill.
   Result in window.M68_RESULT, added to research/model/pog/m68_assists.json as "sim". */
(async () => {
  const T = SIM_TABLES, E = SIM_ENGINE, SEEDS = window.M68_SEEDS || 50, D = T.cal.default, R5 = ["top", "jng", "mid", "bot", "sup"];
  const BANDS = [[0, 10], [10, 15], [15, 20], [20, 25], [25, 30], [30, 35], [35, 99]];
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const B = BANDS.map(() => ({n: 0, a: 0, solo: 0, inv: [0, 0, 0, 0, 0]}));
  const S = new E.Sim(T.P, D);
  for(let gi = 0; gi < drafts.length; gi++){ for(let i = 0; i < SEEDS; i++){ const o = S.run(drafts[gi], seedOf(gi, i), true);
      for(const e of o.steps){ if(e.kind !== "kill") continue; const m = e.t / 60, bi = BANDS.findIndex(([lo, hi]) => m >= lo && m < hi); if(bi < 0) continue;
        const b = B[bi], ast = e.ast || []; b.n++; b.a += ast.length; b.solo += ast.length === 0; b.inv[e.k]++; ast.forEach(j => { b.inv[j]++; }); } }
    window.__m68 = `${gi + 1}/${drafts.length}`; await yieldNow(); }
  const r3 = x => Math.round(x * 1000) / 1000, out = {};
  BANDS.forEach(([lo, hi], i) => { const b = B[i]; out[`${lo}-${hi < 99 ? hi : ""} min`] = {kills: b.n, "assists per kill": r3(b.a / Math.max(1, b.n)), "no-assist share": r3(b.solo / Math.max(1, b.n)),
    "involvement per team kill": Object.fromEntries(R5.map((r, j) => [r, r3(b.inv[j] / Math.max(1, b.n))]))}; });
  window.M68_RESULT = {source: "research/pog/m68_assists_sim.js (3 Dec 2026 AEST), 72 Worlds drafts x " + SEEDS + " seeds, default cal (v63)", "sim": out};
  window.__m68 = "done"; return "done";
})();
