/* State-based base model, test before the build (29 Nov 2026 AEST; Luke: "Check if games are shortened and open bases attacked not
   left open for ages"). An engine copy in page memory only (js/sim-engine.js is not changed) with the m29 app block
   (research/model/memory/m29_base_state.json, "app block") switchable by cal.base_state ("v1" on, "off" = v56):
     - every 10 s slice of each minute, for each side, outside its own windows and chains (spans), with a T3, an inhibitor or a nexus
       tower it can hit: stage 1 (start a base take?) and stage 2 (which) from the live state, as fitted; the take falls at a uniform
       second inside the slice, only if still hittable then; then the outside chain runs the rest (B2, as v56);
     - the per-minute base push is not drawn (the slices replace it), and lane T3s are not drawn by the segment draws outside the
       side's window minutes (inside them the segment draws stay: the window model has no tower option);
     - T3 lane: uniform among the lanes ready (not fitted); a T3 from the slices adds no segment-plate gold (the segment draw would).
   Bookkeeping added for the counts (no random draws): deaths [side, time, respawn], base take times per side.
   Compared, 72 Worlds drafts x SEEDS (window.M30_SEEDS, default 50; seeds as m22 / m27 / m28): v56 (off) v the test copy (v1), real
   numbers from m28 (gol.gg timelines). "Open base left open": for each lane a side opens (its T3), seconds until that side's next base
   take (inhibitor, nexus tower or Nexus), or the game's end if none.
   Results copied to research/model/memory/m30_base_state_test.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m30=" + Date.now())).text();
  window.M30_BLOCK = (await (await fetch("research/model/memory/m29_base_state.json?m30=" + Date.now())).json())["app block"];
  const rep = (a, b, all) => { const n = src.split(a).length - 1; if(n !== (all || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];", "const respawn = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; const DI = [], BT = [[], []], BSN = [0, 0];");
  rep("respawn[o][v] = tk + deathWait(v, tk);", "respawn[o][v] = tk + deathWait(v, tk); DI.push([o, tk, respawn[o][v]]);", 3);
  rep("const note = (t, side, kind, text, who) => {", "const note = (t, side, kind, text, who) => { if(side != null && (kind === \"inhib\" || kind === \"nexus\" || (kind === \"tower\" && (text === \"nexus tower\" || /^T3 /.test(text))))) BT[side].push(t);");
  rep("if(rec){ rec.took = took; windows.push(rec); } };", `if(rec){ rec.took = took; windows.push(rec); } };
    const BSB = (SR && FWO && g0(cal, "base_state", "v1") === "v1" && window.M30_BLOCK) ? window.M30_BLOCK : null;
    const bsMin = (s, t0) => { const o = 1 - s, sg = sd(s), S1 = BSB.stage1, S2 = BSB.stage2;
      for(let t = t0; t < t0 + 60; t += 10){
        if(winner != null) return;
        if(spans[s].some(([a, b]) => a < t + 10 && b >= t)) continue;
        const ready = [0, 1, 2].filter(li => seg[s][li] >= 10 && seg[s][li] < 15), t3d = [0, 1, 2].filter(li => seg[s][li] >= 15 && t3T[s][li] <= t);
        const upInh = t3d.filter(li => inhibBack[s][li] <= t), dn = [0, 1, 2].filter(li => inhibDown(s, li, t));
        const up = {T3: ready.length > 0, inhib: upInh.length > 0, nxt: dn.length > 0 && nxLeft(s, t) > 0};
        if(!up.T3 && !up.inhib && !up.nxt) continue;
        BSN[0]++;
        const ownD = DI.filter(d => d[0] === s && d[1] <= t && t < d[2]).length, enD = DI.filter(d => d[0] === o && d[1] <= t && t < d[2]);
        const ownA = 5 - Math.min(5, ownD), enA = 5 - Math.min(5, enD.length), bk = enD.map(d => d[2] - t).sort((a, b) => a - b);
        const fb = bk.length ? bk[0] : 0, ab = bk.length ? bk[bk.length - 1] : 0;
        const nk = killLog.reduce((a, e) => a + (e[0] >= t - 60 && e[0] < t ? (e[1] === s ? 1 : -1) : 0), 0);
        const x1 = S1.intercept + S1.own_alive * ownA + S1.enemy_alive * enA + S1.per_10s_until_first_back * fb / 10 + S1.per_10s_until_all_back * ab / 10
          + S1.per_1k_lead * clamp(sg * gd / 1000, -15, 15) + S1.per_v1_logit * sg * z + S1.baron_buff * (baronUntil[s] > t) + S1.elder_buff * (elderUntil[s] > t)
          + S1["from 25"] * (t >= 1500) + S1["from 35"] * (t >= 2100) + S1.siege_style_sum * siege_s + S1.net_kills_last_60s * clamp(nk, -5, 5)
          + S1.open_lanes * t3d.length + S1.lanes_ready_for_T3 * ready.length + S1.enemy_inhibs_down * dn.length
          + S1.lane_just_opened * t3d.some(li => t3T[s][li] >= t - 60) + S1.base_take_last_60s * BT[s].some(x => x >= t - 60 && x < t)
          + S1.own_base_under_attack * BT[o].some(x => x >= t - 60 && x < t) + S1.up_T3 * up.T3 + S1.up_inhib * up.inhib + S1.up_nxt * up.nxt;
        if(rng.random() >= sig(x1)) continue;
        BSN[1]++;
        const opts = ["T3", "inhib", "nxt"].filter(k => up[k]), u = opts.map(k => S2[k].intercept + S2[k].per_alive_diff * (ownA - enA) + S2[k].per_10s_until_all_back * ab / 10), mx = Math.max(...u);
        const k = rng.pick(opts, norm(u.map(v => Math.exp(v - mx)))), tr = t + rng.uniform(0, 10);
        if(k === "T3"){ const li = rng.pickUniform(ready), tt = at(tr, "structure", s, true); seg[s][li] = 15; towers[s]++; addGold(s, val.tower); setd(first, "tower", s); setd(ftime, "tower", tt); setd(firstLane, "tower", LANES[li]); t3T[s][li] = tt; note(tt, s, "tower", "T3 " + LANES[li]); if(!inSpan(s, tt)) fwRun(s, tt, tt, 1, 1); }
        else if(k === "inhib"){ const ok = upInh.filter(li => inhibBack[s][li] <= tr); if(!ok.length) continue; const li = rng.pickUniform(ok), tt = at(tr, "structure", s, true);
          inhibBack[s][li] = tt + INHIB_BACK; inhibFall[s][li] = tt; inhibs[s]++; addGold(s, val.inhib); lastBase[s] = t0; note(tt, s, "inhib", "inhibitor " + LANES[li]); if(!inSpan(s, tt)) fwRun(s, tt, tt, 1, 1); }
        else { if(!([0, 1, 2].some(li => inhibDown(s, li, tr)) && nxLeft(s, tr) > 0)) continue; const tt = at(tr, "structure", s, true);
          nxTowers[s]--; towers[s]++; addGold(s, val.tower); nxDown[s].push(tt); nxHist[s].push(tt); lastBase[s] = t0; note(tt, s, "tower", "nexus tower"); if(!inSpan(s, tt)) fwRun(s, tt, tt, 1, 1); } } };`);
  rep("const L = LANES[li]; if(seg[s][li] >= 15) continue;", "const L = LANES[li]; if(seg[s][li] >= 15) continue; if(BSB && seg[s][li] >= 10 && !winM[s].has(m)) continue;");
  rep("const opn = [0, 1, 2].filter(li => seg[s][li] >= 15);", "if(BSB){ bsMin(s, t0); if(winner != null) break; continue; } const opn = [0, 1, 2].filter(li => seg[s][li] >= 15);");
  rep("capped, steps:", "capped, DI, BSN, steps:");
  rep("window.SIM_ENGINE =", "window.M30_ENG =");
  new Function(src)();
  const E = window.M30_ENG, T = SIM_TABLES, SEEDS = window.M30_SEEDS || 50, D = T.cal.default, CHAIN = 60;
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
      t3nx: nx.length && wt3.length ? nx[0] - wt3[0] : null, inx: nx.length && inh.length ? nx[0] - inh[0] : null, idle, br: breaks(o), bsn: o.BSN}; };
  const summ = G => { const n = G.length, idle = G.flatMap(g => g.idle), out = G.reduce((a, g) => a + g.out, 0), br = {};
    G.forEach(g => { for(const k in g.br) br[k] = (br[k] || 0) + g.br[k]; });
    return {games: n, "length min (10/25/50/75/90%)": qq(G.map(g => g.len)), "45+ min": r3(G.filter(g => g.len >= 45).length / n), "50+ min": r3(G.filter(g => g.len >= 50).length / n),
      "kills per game": r3(G.reduce((a, g) => a + g.kills, 0) / n), "blue win": r3(G.filter(g => g.blue).length / n),
      "per game (both sides)": {T3: r3(G.reduce((a, g) => a + g.T3, 0) / n), inhib: r3(G.reduce((a, g) => a + g.inhib, 0) / n), nxt: r3(G.reduce((a, g) => a + g.nxt, 0) / n)},
      "base takes outside windows per game": r3(out / n), "outside pushes started per game": r3(G.reduce((a, g) => a + g.starts, 0) / n), "outside takes with all 10 alive": out ? r3(G.reduce((a, g) => a + g.out10, 0) / out) : null,
      "loser opens a lane back": r3(G.filter(g => g.back).length / n),
      "winner's first T3 to the Nexus s": qq(G.map(g => g.t3nx).filter(v => v != null)), "first inhibitor to the Nexus s": qq(G.map(g => g.inx).filter(v => v != null)),
      "open lane left open: s from a T3 to that side's next base take (10/25/50/75/90%)": qq(idle), "open lane left 3+ min": r3(idle.filter(v => v >= 180).length / idle.length),
      "open lane left 5+ min": r3(idle.filter(v => v >= 300).length / idle.length), "rule breaks beyond 1 s rounding": br, "state model: eligible slices per game (both sides) | starts drawn per game": [r3(G.reduce((a, g) => a + g.bsn[0], 0) / n), r3(G.reduce((a, g) => a + g.bsn[1], 0) / n)]}; };
  const run = cal => { const S = new E.Sim(T.P, cal), G = []; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++) G.push(game(S.run(x, seedOf(gi, i), true))); }); return G; };
  const R = {engine: "test copy of js/sim-engine.js (v56) in page memory, m29 app block", drafts: drafts.length, seeds: SEEDS};
  let same = 0, n = 0; const A = new SIM_ENGINE.Sim(T.P, D), Boff = new E.Sim(T.P, Object.assign({}, D, {base_state: "off"}));
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A.run(x, seedOf(gi, i), true), b = Boff.run(x, seedOf(gi, i), true); n++;
    if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["test copy with base_state off = app engine v56 (games)"] = [same, n];
  const G0 = run(Object.assign({}, D, {base_state: "off"})), G1 = run(D);
  R.v56 = summ(G0); R["state-based test"] = summ(G1);
  R["v56, 45+ min games"] = summ(G0.filter(g => g.len >= 45)); R["state-based test, 45+ min games"] = summ(G1.filter(g => g.len >= 45));
  const g2 = E.inputs(T, "T1", "TES", {top: "Jayce", jng: "Jarvan IV", mid: "Viktor", bot: "Xayah", sup: "Poppy"}, {top: "K'Sante", jng: "Pantheon", mid: "Syndra", bot: "Kalista", sup: "Seraphine"}).x;
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const o2 = new E.Sim(T.P, D).run(g2, 3187772510790416, true);
  R["T1 v TES game 2 (seed 3187772510790416), state-based test"] = {winner: o2.winner, sec: o2.sec, kills: o2.kills,
    base: o2.steps.filter(s => ["inhib", "nexus"].includes(s.kind) || (s.kind === "tower" && (s.text === "nexus tower" || /^T3 /.test(s.text)))).map(s => `${mmss(s.t)} ${s.side} ${s.text}`)};
  window.M30_RESULT = R; return "done";
})();
