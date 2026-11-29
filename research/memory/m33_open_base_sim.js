/* Why open bases don't end games: won fights with the base open, sim side (29 Nov 2026 AEST; Luke: "Yes, measure it"). Same reading as
   m33_open_base_fights.py, from each window record (structures left at the fight's start, players alive at its last kill, what it took),
   in engine copies built in page memory only (js/sim-engine.js is not changed), each tagged with why its window stopped:
     reset (stage 1 drew "reset"), nothing up, rule (structure rules: the target not hittable at its take second), losers back (the Nexus
     time came after the last loser was back), Nexus (it fell), 8 steps.
   Engines: v56 (app engine + tags) and the towers-in-windows test copy (m32's patches with m31's block + tags). 72 Worlds drafts x 50
   seeds (seeds as m22 / m27 / m28). Results copied to research/model/memory/m33_open_base_sim.json. */
(async () => {
  const base = await (await fetch("js/sim-engine.js?m33=" + Date.now())).text();
  window.M32_TOWERS = (await (await fetch("research/model/memory/m31_tower_window.json?m33=" + Date.now())).json())["app block"];
  const build = (name, withTowers) => { let src = base;
    const rep = (a, b, all) => { const n = src.split(a).length - 1; if(n !== (all || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
    if(withTowers){
  rep("const FWO = (SR && FW && FW.outside) ? FW.outside : null;", `const FWO = (SR && FW && FW.outside) ? FW.outside : null;
    const TW = (FWO && g0(cal, "tower_window", "v1") === "v1" && window.M32_TOWERS) ? window.M32_TOWERS : null;
    const twPush = TW ? Object.fromEntries(Object.entries(TW.segments.size_dist).map(([k, v]) => [k, table(v)])) : null;
    if(twPush) ["0_early", "0", "1", "2"].forEach(k => { if(!twPush[k]) twPush[k] = twPush["0"] || [[1], [1]]; });`);
  rep("herald: !takenOnce.herald && t >= SPAWN.herald, grub: !takenOnce.grub && t >= SPAWN.grub};", "herald: !takenOnce.herald && t >= SPAWN.herald, grub: !takenOnce.grub && t >= SPAWN.grub}; if(TW){ A.outer = [0, 1, 2].some(li => seg[s][li] < 10); A.T3 = [0, 1, 2].some(li => seg[s][li] >= 10 && seg[s][li] < 15); }");
  rep("const fwTake = (k, s, tt, ta) => {", `const twTake = (k, s, tt) => { const ls = [0, 1, 2].filter(li => k === "outer" ? seg[s][li] < 10 : seg[s][li] >= 10 && seg[s][li] < 15); if(!ls.length) return;
      const li = rng.pickUniform(ls), L = LANES[li], nextT = 5 * (Math.floor(seg[s][li] / 5) + 1);
      while(seg[s][li] < nextT){ seg[s][li]++; addGold(s, m < 14 ? val.plate_early : val.plate); }
      towers[s]++; addGold(s, val.tower); setd(first, "tower", s); setd(ftime, "tower", tt); setd(firstLane, "tower", L); note(tt, s, "tower", "T" + (seg[s][li] / 5) + " " + L);
      if(seg[s][li] === 15) t3T[s][li] = tt; };
    const fwTake = (k, s, tt, ta) => { if(k === "outer" || k === "T3"){ twTake(k, s, tt); return; }`);
  rep("const o = 1 - w, sg = sd(w), S1 = FW.stage1, S2 = FW.stage2,", "const TWw = TW && !outside, o = 1 - w, sg = sd(w), S1 = TWw ? TW.stage1 : FW.stage1, S2 = TWw ? TW.stage2 : FW.stage2, OPTS_ = TWw ? TW.options : FW.options, TQS = TWw ? TW.take_q : FW.take_q,");
  rep("const [A] = fwAvail(w, ta), up = FW.options.filter(k => A[k]);", "const [A] = fwAvail(w, ta), up = OPTS_.filter(k => A[k]);");
  rep('+ FW.options.reduce((a, k) => a + S1["up_" + k] * (A[k] ? 1 : 0), 0);', '+ OPTS_.reduce((a, k) => a + S1["up_" + k] * (A[k] ? 1 : 0), 0);');
  rep("TQ = FW.take_q[k] || {}", "TQ = TQS[k] || {}");
  rep("TQ.pooled || FW.take_q.all;", "TQ.pooled || TQS.all;");
  rep('fwTake(k, w, at(tk, k === "inhib" || k === "nxt" ? "structure" : "monster", w, true), ta);', 'fwTake(k, w, at(tk, k === "inhib" || k === "nxt" || k === "outer" || k === "T3" ? "structure" : "monster", w, true), ta);');
  rep("const sc = SEGC,", "const sc = TW ? TW.segments.coef : SEGC,");
  rep('const [sz, pz] = this.spush[tier === 0 && m < 14 ? "0_early" : String(tier)];', 'const [sz, pz] = (twPush || this.spush)[tier === 0 && m < 14 ? "0_early" : String(tier)];');
  rep("const L = LANES[li]; if(seg[s][li] >= 15) continue;", "const L = LANES[li]; if(seg[s][li] >= 15) continue; if(TW && winM[s].has(m)) continue;");
    }
    rep("let ta = t1; const took = [];", "let ta = t1; const took = []; let RSN = \"8 steps\", RSJ = null;");
    rep("        if(!up.length) break;", "        if(!up.length){ RSN = \"nothing up\"; break; }");
    rep("        if(rng.random() >= sig(x1)) break;", "        if(rng.random() >= sig(x1)){ RSN = \"reset\"; RSJ = j; break; }");
    rep('if(k === "nxt" && !(dnT && nxLeft(w, tk) > 0)) break;', 'if(k === "nxt" && !(dnT && nxLeft(w, tk) > 0)){ RSN = "rule"; break; }');
    rep('if(k === "nexus" && !(dnT && nxStanding(w, tk) === 0)) break;', 'if(k === "nexus" && !(dnT && nxStanding(w, tk) === 0)){ RSN = "rule"; break; }');
    rep("inhibBack[w][li] <= tk)) break; }", "inhibBack[w][li] <= tk)){ RSN = \"rule\"; break; } }");
    rep("          if(tk >= allBack) break;", "          if(tk >= allBack){ RSN = \"losers back\"; break; }");
    rep('tk = EG ? gapAfter("structure", w) : cur + 1; if(tk >= allBack) break;', 'tk = EG ? gapAfter("structure", w) : cur + 1; if(tk >= allBack){ RSN = "losers back"; break; }');
    rep("inhibDown(w, li, tk)))) break; }", "inhibDown(w, li, tk)))){ RSN = \"rule\"; break; } }");
    rep('took.push(k); fwTake(k, w, at(tk, "structure", w, true)); break; }', 'took.push(k); fwTake(k, w, at(tk, "structure", w, true)); RSN = "Nexus"; break; }');
    rep("if(rec){ rec.took = took; windows.push(rec); } };", "if(rec){ rec.took = took; rec.reason = RSN; rec.resetStep = RSJ; windows.push(rec); } };");
    rep("window.SIM_ENGINE =", `window.${name} =`);
    new Function(src)(); return window[name]; };
  const T = SIM_TABLES, D = T.cal.default, SEEDS = window.M33_SEEDS || 50;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const r3 = x => Math.round(x * 1000) / 1000, EDGE = d => d >= 3 ? "ahead 3+" : d >= 1 ? "ahead 1-2" : "even or behind";
  const BASEK = ["inhib", "nxt", "nexus"], RS = ["Nexus", "reset", "losers back", "rule", "nothing up", "8 steps"];
  const measure = (E, label) => { const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
    const S = new E.Sim(T.P, D), W = []; let games = 0, same = null;
    drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); games++;
      (o.windows || []).filter(w => !w.outside && w.left != null).forEach(w => W.push({left: w.left, edge: EDGE(w.alive[0] - w.alive[1]), took: w.took, reason: w.reason, rj: w.resetStep})); } });
    const R = {label, games, "won fights with the base open per game": r3(W.length / games), "by structures left": {}};
    for(const L of [0, 1, 2, 3]){ const q = W.filter(w => w.left === L); if(!q.length) continue;
      const r = {fights: q.length, Nexus: r3(q.filter(w => w.took.includes("nexus")).length / q.length), "any base structure": r3(q.filter(w => w.took.some(k => BASEK.includes(k))).length / q.length),
        nothing: r3(q.filter(w => !w.took.length).length / q.length)};
      for(const e of ["ahead 3+", "ahead 1-2", "even or behind"]){ const qe = q.filter(w => w.edge === e); if(qe.length) r[e] = [qe.length, r3(qe.filter(w => w.took.includes("nexus")).length / qe.length)]; }
      r["why the window stopped (share)"] = Object.fromEntries(RS.map(k => [k, r3(q.filter(w => w.reason === k).length / q.length)]));
      const rs = q.filter(w => w.reason === "reset"); r["reset at step 0 / 1 / 2+ (share of resets)"] = rs.length ? [0, 1, 2].map(j => r3(rs.filter(w => j < 2 ? w.rj === j : w.rj >= 2).length / rs.length)) : null;
      R["by structures left"][String(L)] = r; }
    return R; };
  const V56 = build("M33_V56", false), TWE = build("M33_TW", true);
  /* replay check: the tagged v56 copy gives the app engine's games */
  let same = 0, n = 0; const A = new SIM_ENGINE.Sim(T.P, D), B = new V56.Sim(T.P, D);
  const d0 = WORLDS_LIVE.games.map(g => SIM_ENGINE.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  d0.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A.run(x, seedOf(gi, i), true), b = B.run(x, seedOf(gi, i), true); n++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  window.M33_RESULT = {drafts: 72, seeds: SEEDS, "tagged v56 copy = app engine (games)": [same, n], v56: measure(V56, "v56"), towers: measure(TWE, "towers-in-windows test copy (m31 block)")};
  return "done";
})();
