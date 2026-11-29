/* Lane towers as fight-window options, test before the build (29 Nov 2026 AEST; plan research/memory/tower-window-plan.md; Luke: "Plan
   t1-3 idea and build if looks promising as I am afk"). An engine copy in page memory only (js/sim-engine.js is not changed) with the
   m31 app block (research/model/memory/m31_tower_window.json, "app block") switchable by cal.tower_window ("v1" on, "off" = v56):
     - windows (not outside chains) use m31's stage 1 / stage 2 / take times, with two more options: outer (a T1 or T2 standing in some
       lane) and T3 (a lane whose T1 and T2 are down); a tower take drops the lane's next tower (its remaining segments with their plate
       gold, then the tower); the lane is uniform among those eligible (not fitted);
     - the winners' segment draws skip their window minutes, with m31's segment table and push sizes (refitted without them);
     - outside chains, base push and monsters as v56.
   Counts as m30 (same definitions; real numbers from m28). Results copied to research/model/memory/m32_tower_window_test.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m32=" + Date.now())).text();
  window.M32_TOWERS = (await (await fetch("research/model/memory/m31_tower_window.json?m32=" + Date.now())).json())["app block"];
  const rep = (a, b, all) => { const n = src.split(a).length - 1; if(n !== (all || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; const DI = [];");
  rep("respawn[o][v] = tk + deathWait(v, tk);", "respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v]]);", 3);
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
  rep("capped, steps:", "capped, DI, steps:");
  rep("window.SIM_ENGINE =", "window.M32_ENG =");
  new Function(src)();
  const E = window.M32_ENG, T = SIM_TABLES, SEEDS = window.M32_SEEDS || 50, D = T.cal.default, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const kOf = s => s.kind === "inhib" ? "inhib" : s.kind === "nexus" ? "nexus" : s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : /^T3 /.test(s.text) ? "T3" : "outer") : ["dragon", "elder", "baron", "herald", "grubs"].includes(s.kind) ? s.kind : null;
  const BASE = new Set(["T3", "inhib", "nxt"]), OPT = new Set(["dragon", "elder", "baron", "herald", "grubs", "inhib", "nxt", "nexus"]);
  const lane = txt => (txt.match(/(TOP|MID|BOT)/) || [])[1];
  /* rule breaks beyond 1 s rounding, as m27 */
  const breaks = o => { const c = {nxt_no_inhib: 0, nexus_no_inhib: 0, nexus_tower_standing: 0, inhib_already_down: 0, over_2_nxt_down: 0, inhib_before_t3: 0}, r = 1;
    const inh = {blue: [], red: []}, nx = {blue: [], red: []}, t3 = {blue: new Set(), red: new Set()};
    for(const s of o.steps){ const sd = s.side, t = s.t; if(!sd) continue;
      const dn = inh[sd].some(([tt]) => tt <= t && t < tt + 300 + r), ndMax = nx[sd].filter(x => x <= t && t < x + 180 + r).length, ndMin = nx[sd].filter(x => x + r <= t && t + r < x + 180).length;
      if(s.kind === "tower" && /^T3 /.test(s.text)) t3[sd].add(lane(s.text));
      if(s.kind === "inhib"){ const L = lane(s.text); if(!t3[sd].has(L)) c.inhib_before_t3++; if(inh[sd].some(([tt, l]) => l === L && tt + r <= t && t + r < tt + 300)) c.inhib_already_down++; inh[sd].push([t, L]); }
      else if(s.kind === "tower" && s.text === "nexus tower"){ if(!dn) c.nxt_no_inhib++; if(ndMin >= 2) c.over_2_nxt_down++; nx[sd].push(t); }
      else if(s.kind === "nexus"){ if(!dn) c.nexus_no_inhib++; if(ndMax < 2) c.nexus_tower_standing++; } }
    return c; };
  /* one game: the real reading (m28) of its play-by-play, plus open-lane idle times */
  const game = o => { const alive = (sd, t) => 5 - o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length;
    const objs = o.steps.map(s => ({t: s.t, w: s.side, k: kOf(s), L: lane(s.text || "")})).filter(q => q.k && q.w);
    const ks = o.steps.filter(s => s.kind === "kill"), Fl = []; let cur = null;
    ks.forEach(s => { if(!cur || s.t - cur.t1 > 20){ cur = {t0: s.t, t1: s.t, b: 0, r: 0}; Fl.push(cur); } cur.t1 = s.t; cur[s.side === "blue" ? "b" : "r"]++; });
    const sp = {blue: [], red: []}; Fl.forEach((f, j) => { const w = f.b > f.r ? "blue" : f.r > f.b ? "red" : null; if(!w) return; const nf = j + 1 < Fl.length ? Fl[j + 1].t0 : 1e9;
      let a = f.t1, last = f.t1; for(const q of objs.filter(q => q.w === w && f.t0 <= q.t && q.t < nf)){ if(q.t - a > CHAIN) break; a = Math.max(a, q.t); last = Math.max(last, q.t); } sp[w].push([f.t0, last]); });
    const fst = Fl.map(f => f.t0), role = new Map();
    for(const w of ["blue", "red"]){ const used = new Set();
      for(const a of objs.filter(q => q.w === w && BASE.has(q.k))){ if(used.has(a) || sp[w].some(([s0, s1]) => s0 <= a.t && a.t <= s1)) continue;
        used.add(a); role.set(a, "start"); const nf = fst.find(t => t > a.t) ?? 1e9; let an = a.t;
        for(const q of objs.filter(q => q.w === w && a.t < q.t && q.t < nf)){ if(q.t - an > CHAIN) break; an = Math.max(an, q.t); if(BASE.has(q.k)) used.add(q); if(OPT.has(q.k) && !role.has(q)) role.set(q, "chain"); } } }
    const B = objs.filter(q => BASE.has(q.k) || q.k === "nexus"); let out = 0, out10 = 0, starts = 0;
    B.forEach(q => { const p = sp[q.w].some(([s0, s1]) => s0 <= q.t && q.t <= s1) ? "window" : role.get(q) || "other";
      if(p !== "window"){ out++; const w = SI[q.w]; if(alive(w, q.t) === 5 && alive(1 - w, q.t) === 5) out10++; if(p === "start") starts++; } });
    const win = o.winner, lose = win === "blue" ? "red" : "blue", wt3 = B.filter(q => q.w === win && q.k === "T3").map(q => q.t), nx = B.filter(q => q.k === "nexus").map(q => q.t), inh = B.filter(q => q.k === "inhib").map(q => q.t);
    const idle = B.filter(q => q.k === "T3").map(q => { const nb = B.find(r => r.w === q.w && r.t > q.t && r.k !== "T3"); return (nb ? nb.t : o.sec) - q.t; });
    return {len: o.sec / 60, kills: o.kills[0] + o.kills[1], blue: o.winner === "blue", T3: B.filter(q => q.k === "T3").length, inhib: inh.length, nxt: B.filter(q => q.k === "nxt").length,
      out, out10, starts, back: wt3.length > 0 && B.some(q => q.w === lose && q.k === "T3" && q.t > wt3[0]),
      t3nx: nx.length && wt3.length ? nx[0] - wt3[0] : null, inx: nx.length && inh.length ? nx[0] - inh[0] : null, idle, br: breaks(o)}; };
  const summ = G => { const n = G.length, idle = G.flatMap(g => g.idle), out = G.reduce((a, g) => a + g.out, 0), br = {};
    G.forEach(g => { for(const k in g.br) br[k] = (br[k] || 0) + g.br[k]; });
    return {games: n, "length min (10/25/50/75/90%)": qq(G.map(g => g.len)), "45+ min": r3(G.filter(g => g.len >= 45).length / n), "50+ min": r3(G.filter(g => g.len >= 50).length / n),
      "kills per game": r3(G.reduce((a, g) => a + g.kills, 0) / n), "blue win": r3(G.filter(g => g.blue).length / n),
      "per game (both sides)": {T3: r3(G.reduce((a, g) => a + g.T3, 0) / n), inhib: r3(G.reduce((a, g) => a + g.inhib, 0) / n), nxt: r3(G.reduce((a, g) => a + g.nxt, 0) / n)},
      "base takes outside windows per game": r3(out / n), "outside pushes started per game": r3(G.reduce((a, g) => a + g.starts, 0) / n), "outside takes with all 10 alive": out ? r3(G.reduce((a, g) => a + g.out10, 0) / out) : null,
      "loser opens a lane back": r3(G.filter(g => g.back).length / n),
      "winner's first T3 to the Nexus s": qq(G.map(g => g.t3nx).filter(v => v != null)), "first inhibitor to the Nexus s": qq(G.map(g => g.inx).filter(v => v != null)),
      "open lane left open: s from a T3 to that side's next base take (10/25/50/75/90%)": qq(idle), "open lane left 3+ min": r3(idle.filter(v => v >= 180).length / idle.length),
      "open lane left 5+ min": r3(idle.filter(v => v >= 300).length / idle.length), "rule breaks beyond 1 s rounding": br}; };
  const run = cal => { const S = new E.Sim(T.P, cal), G = []; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++) G.push(game(S.run(x, seedOf(gi, i), true))); }); return G; };
  const R = {engine: "test copy of js/sim-engine.js (v56) in page memory, m31 app block (towers)", drafts: drafts.length, seeds: SEEDS};
  let same = 0, n = 0; const A = new SIM_ENGINE.Sim(T.P, D), Boff = new E.Sim(T.P, Object.assign({}, D, {tower_window: "off"}));
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A.run(x, seedOf(gi, i), true), b = Boff.run(x, seedOf(gi, i), true); n++;
    if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["test copy with tower_window off = app engine v56 (games)"] = [same, n];
  const G0 = run(Object.assign({}, D, {tower_window: "off"})), G1 = run(D);
  R.v56 = summ(G0); R["tower-window test"] = summ(G1);
  R["v56, 45+ min games"] = summ(G0.filter(g => g.len >= 45)); R["tower-window test, 45+ min games"] = summ(G1.filter(g => g.len >= 45));
  const g2 = E.inputs(T, "T1", "TES", {top: "Jayce", jng: "Jarvan IV", mid: "Viktor", bot: "Xayah", sup: "Poppy"}, {top: "K'Sante", jng: "Pantheon", mid: "Syndra", bot: "Kalista", sup: "Seraphine"}).x;
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const o2 = new E.Sim(T.P, D).run(g2, 3187772510790416, true);
  R["T1 v TES game 2 (seed 3187772510790416), tower-window test"] = {winner: o2.winner, sec: o2.sec, kills: o2.kills,
    base: o2.steps.filter(s => ["inhib", "nexus"].includes(s.kind) || (s.kind === "tower" && (s.text === "nexus tower" || /^T3 /.test(s.text)))).map(s => `${mmss(s.t)} ${s.side} ${s.text}`)};
  window.M32_RESULT = R; return "done";
})();
