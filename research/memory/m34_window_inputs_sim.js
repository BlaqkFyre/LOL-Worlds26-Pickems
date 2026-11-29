/* Why sim windows reset more than real ones: the window model's step-0 inputs, sim side (29 Nov 2026 AEST; same counts as
   m34_window_inputs.py). An engine copy in page memory only (js/sim-engine.js is not changed) records, for every window after a won fight,
   the inputs fwRun reads at step 0 (players alive, seconds until the first / last loser is back, lead, v1 term, buffs, minute, what is up)
   and its stage 1 value. 72 Worlds drafts x 50 seeds (seeds as m22 / m27 / m28). Results copied to
   research/model/memory/m34_window_inputs_sim.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m34=" + Date.now())).text();
  const rep = (a, b) => { const n = src.split(a).length - 1; if(n !== 1) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("        if(rec && j === 0) rec.alive = [ownA, enA];", "        if(rec && j === 0){ rec.alive = [ownA, enA]; if(!outside) rec.s0 = {own: ownA, en: enA, fb, ab, lead: clamp(sg * gd / 1000, -15, 15), z: sg * z, baron: +(baronUntil[w] > ta), elder: +(elderUntil[w] > ta), min: ta / 60, up: up.slice(), x1: null}; }");
  rep("        const x1 = outside ? L1(S1) + L1(FWO.stage1) : L1(S1);", "        const x1 = outside ? L1(S1) + L1(FWO.stage1) : L1(S1); if(rec && j === 0 && !outside) rec.s0.x1 = x1;");
  rep("window.SIM_ENGINE =", "window.M34_ENG =");
  new Function(src)();
  const E = window.M34_ENG, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M34_SEEDS || 50, OPT = T.window.options;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const r3 = x => Math.round(x * 1000) / 1000, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, QS = [.1, .25, .5, .75, .9];
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return r3(a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)); }); };
  const sig = x => 1 / (1 + Math.exp(-x));
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const S = new E.Sim(T.P, D), W = []; let games = 0;
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); games++; (o.windows || []).filter(w => !w.outside && w.s0).forEach(w => W.push(w)); } });
  const summary = q => ({fights: q.length, "mean own alive": r3(mean(q.map(w => w.s0.own))), "mean enemy alive": r3(mean(q.map(w => w.s0.en))),
    "mean s until first loser back": r3(mean(q.map(w => w.s0.fb))), "mean s until all losers back": r3(mean(q.map(w => w.s0.ab))),
    "s until all losers back (10/25/50/75/90%)": qq(q.map(w => w.s0.ab)), "share with no loser dead": r3(q.filter(w => w.s0.ab === 0).length / q.length),
    "mean lead (k, winner's side)": r3(mean(q.map(w => w.s0.lead))), "mean v1 (winner's side, sim scale = v1 x cal.gain)": r3(mean(q.map(w => w.s0.z))),
    "baron buff": r3(mean(q.map(w => w.s0.baron))), "elder buff": r3(mean(q.map(w => w.s0.elder))), "mean minute": r3(mean(q.map(w => w.s0.min))),
    "up (share)": Object.fromEntries(OPT.map(k => [k, r3(q.filter(w => w.s0.up.includes(k)).length / q.length)])),
    "app stage 1 take chance at step 0 (mean)": r3(mean(q.filter(w => w.s0.x1 != null).map(w => sig(w.s0.x1)))), "real share taking something": r3(q.filter(w => w.took.length).length / q.length),
    "first take (share of fights)": Object.fromEntries(OPT.map(k => [k, r3(q.filter(w => w.took[0] === k).length / q.length)])),
    "Nexus in the window": r3(q.filter(w => w.took.includes("nexus")).length / q.length)});
  const R = {engine: "v56 copy in page memory (step-0 inputs recorded)", drafts: drafts.length, seeds: SEEDS, games, "won fights per game": r3(W.length / games),
    "all won fights": summary(W), "no lane open": summary(W.filter(w => w.left == null)),
    "by structures left": Object.fromEntries([0, 1, 2, 3].map(L => [String(L), summary(W.filter(w => w.left === L))]))};
  window.M34_RESULT = R; return "done";
})();
