/* Kill shape, step 2: engine-copy test of fight type and size from the game state (29 Nov 2026 AEST; plan research/memory/kill-shape-plan.md;
   Luke: "Fit test"). An engine copy in page memory only (js/sim-engine.js is not changed) with m46's app block
   (research/model/memory/m46_fight_size_state.json), setting cal.fight_size ("v1" / "off" = v57):
     type: m46's refitted type model (today's inputs + abs-lead bands, the bands from minute 25, the gold leader's base open: a T3 of the
       leader's opponent down at the minute's start) in place of today's type_early coefficients;
     size: from minute 14, kills drawn from m46's table for the fight's type, stage and lead band (before minute 14 today's early tables).
   72 Worlds drafts x SEEDS (window.M47_SEEDS, default 50; seeds as m22 / m27 / m28). Checks first that the page's tables are the ones
   m46's port check reproduced (SIM_TABLES.P.fight_typed v fighttypes.json, via m46's app copy). Measures: m30's (length, base takes,
   rule breaks), kill shape as m44 (kills per game, 40+ / 15 or fewer, loser kills, margins, role kill share, kill participation,
   assists per kill) and m45 (kills per fight by gold lead, kills per minute by game length). Results copied to
   research/model/memory/m47_fight_size_test.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m47=" + Date.now())).text();
  const M46 = await (await fetch("research/model/memory/m46_fight_size_state.json?m47=" + Date.now())).json();
  window.M47_FS = M46["app block"];
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("const FWO = (SR && FW && FW.outside) ? FW.outside : null;", `const FWO = (SR && FW && FW.outside) ? FW.outside : null;
    const FS = (g0(cal, "fight_size", "v1") === "v1" && window.M47_FS) ? window.M47_FS : null;
    const fsBand = () => { const a = Math.abs(gd) / 1000; return a < 2 ? "0-2k" : a < 5 ? "2-5k" : a < 10 ? "5-10k" : "10k+"; };
    const fsX = tc => { const a = Math.abs(gd) / 1000, b1 = a >= 2 && a < 5, b2 = a >= 5 && a < 10, b3 = a >= 10, late = m >= 25, ld = gd > 0 ? 0 : 1, open = gd !== 0 && [0, 1, 2].some(li => seg[ld][li] >= 15);
      return tc["lead 2-5k"] * b1 + tc["lead 5-10k"] * b2 + tc["lead 10k+"] * b3 + tc["lead 2-5k from 25"] * (b1 && late) + tc["lead 5-10k from 25"] * (b2 && late) + tc["lead 10k+ from 25"] * (b3 && late) + tc["leader base open"] * open; };`);
  rep('const zt = [0, ...["skirmish", "teamfight"].map(t => { const tc = TC[t];', 'const zt = [0, ...["skirmish", "teamfight"].map(t => { const tc = FS ? FS.type_coef[t] : TC[t];');
  rep("+ tc.log1p_kills_last_2min * Math.log1p(k2) + ewTerm(tc); })];", "+ tc.log1p_kills_last_2min * Math.log1p(k2) + ewTerm(tc) + (FS ? fsX(tc) : 0); })];");
  rep('[sizes, pr] = table(EKC && m < 14 && FTc.size_table_early ? FTc.size_table_early[ftype][m < 5 ? "0-4" : m < 10 ? "5-9" : "10-13"] : FTc.size_table[ftype][FPH(m)]);',
      '[sizes, pr] = table(EKC && m < 14 && FTc.size_table_early ? FTc.size_table_early[ftype][m < 5 ? "0-4" : m < 10 ? "5-9" : "10-13"] : FS ? FS.size_table[ftype][FPH(m)][fsBand()] : FTc.size_table[ftype][FPH(m)]);');
  rep("capped, steps:", "capped, DI, steps:");
  rep("window.SIM_ENGINE =", "window.M47_ENG =");
  new Function(src)();
  const E = window.M47_ENG, T = SIM_TABLES, SEEDS = window.M47_SEEDS || 50, D = T.cal.default, CHAIN = 60;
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
  /* kill shape (m44) and fight rate (m45) from each game */
  const RK = ["top", "jng", "mid", "bot", "sup"], LB = [[0, 28, "under 28"], [28, 33, "28-33"], [33, 38, "33-38"], [38, 45, "38-45"], [45, 999, "45+"]];
  const LEADB = a => a < 2 ? "0-2k" : a < 5 ? "2-5k" : a < 10 ? "5-10k" : "10k+";
  const kshape = o => { const ws = o.winner, ls = ws === "blue" ? "red" : "blue", kw = o.kills[ws === "blue" ? 0 : 1], kl = o.kills[ws === "blue" ? 1 : 0];
    const kt = o.steps.filter(s => s.kind === "kill").map(s => s.t); let f = null; const fs = []; kt.forEach(t => { if(!f || t - f.last > 20){ f = {t0: t, last: t, n: 0}; fs.push(f); } f.last = t; f.n++; });
    return {kw, kl, len: o.sec / 60, W: RK.map(r => o.ps[ws][r]), L: RK.map(r => o.ps[ls][r]), fights: fs.map(f => [f.n, LEADB(Math.abs(o.gd[Math.floor(f.t0 / 60)] || 0) / 1000)])}; };
  const ksum = K => { const n = K.length, tot = K.map(g => g.kw + g.kl), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const out = {"kills per game (10/25/50/75/90%)": qq(tot), "kills per game (mean)": r3(mean(tot)), "games with 40 or more kills": r3(tot.filter(v => v >= 40).length / n), "games with 15 or fewer kills": r3(tot.filter(v => v <= 15).length / n),
      "loser kills (10/25/50/75/90%)": qq(K.map(g => g.kl)), "games with the loser on 3 kills or fewer": r3(K.filter(g => g.kl <= 3).length / n), "games won by 15+ kills": r3(K.filter(g => g.kw - g.kl >= 15).length / n),
      "winner's share of kills (mean)": r3(mean(K.map(g => g.kw / Math.max(1, g.kw + g.kl))))};
    for(const [who, nm, tk] of [["W", "winners", "kw"], ["L", "losers", "kl"]]){ const Q = K.filter(g => g[tk] > 0);
      out[`kill share by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(Q.reduce((a, g) => a + g[who][i].k, 0) / Q.reduce((a, g) => a + g[tk], 0))]));
      out[`kill participation by role, ${nm}`] = Object.fromEntries(RK.map((r, i) => [r, r3(mean(Q.map(g => (g[who][i].k + g[who][i].a) / g[tk])))]));
      out[`assists per team kill, ${nm}`] = r3(Q.reduce((a, g) => a + g[who].reduce((x, p) => x + p.a, 0), 0) / Q.reduce((a, g) => a + g[tk], 0)); }
    const lb = {}; K.forEach(g => { const b = LB.find(([lo, hi]) => lo <= g.len && g.len < hi)[2]; const z = lb[b] = lb[b] || [0, 0, 0, 0]; z[0]++; z[1] += g.kw + g.kl; z[2] += (g.kw + g.kl) / g.len; z[3] += g.kw + g.kl >= 40; });
    out["by game length (games, kills per game, kills per minute, 40+ share)"] = Object.fromEntries(LB.map(([, , b]) => [b, lb[b] ? [lb[b][0], r3(lb[b][1] / lb[b][0]), r3(lb[b][2] / lb[b][0]), r3(lb[b][3] / lb[b][0])] : null]));
    const fl = {}; K.forEach(g => g.fights.forEach(([nn, b]) => { const z = fl[b] = fl[b] || [0, 0, 0]; z[0]++; z[1] += nn; z[2] += nn === 1; }));
    out["kills per fight by gold lead (fights, kills per fight, 1-kill share)"] = Object.fromEntries(["0-2k", "2-5k", "5-10k", "10k+"].map(b => [b, fl[b] ? [fl[b][0], Math.round(fl[b][1] / fl[b][0] * 100) / 100, r3(fl[b][2] / fl[b][0])] : null]));
    return out; };
  const run = cal => { const S = new E.Sim(T.P, cal), G = [], K = []; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); G.push(game(o)); K.push(kshape(o)); } });
    const out = summ(G); out["kill shape"] = ksum(K); return out; };
  const R = {engine: "test copy of js/sim-engine.js (v57) in page memory, m46 app block", drafts: drafts.length, seeds: SEEDS};
  const OFF = {fight_size: "off"};
  let same = 0, n = 0; const Aeng = new SIM_ENGINE.Sim(T.P, D), Boff = new E.Sim(T.P, Object.assign({}, D, OFF));
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = Aeng.run(x, seedOf(gi, i), true), b = Boff.run(x, seedOf(gi, i), true); n++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["test copy with fight_size off = app engine v57 (games)"] = [same, n];
  R.v57 = run(Object.assign({}, D, OFF)); R["fight size v1"] = run(D);
  window.M47_RESULT = R; return "done";
})();
