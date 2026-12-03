/* v64 check (3 Dec 2026 AEST; Luke: "Keep A, fix sim ADCs", "Yes, build v64"): fp_alive (fight players drawn among the alive),
   push_assists "v2" (push kills' assists from the fitted assist model), vision "v2" (vision by role and result). Loaded into a tab of
   the app served locally (fetch + eval), after the build.
   1. Replay: 72 Worlds drafts x 20 seeds, default and alt cal: all three off = m65's v62 / v63 (cb2982b9 / 49a9deb2); each alone.
   2. Rules and shape (m60's measures, 72 x SEEDS, window.M70_SEEDS default 50): v63 (all three off) and v64.
   3. Ratings and box score by role and result (as m66) and assists by minute band (as m68), v63 and v64, against the real numbers
      in research/model/pog/m66_ratings.json and m68_assists.json.
   Progress in window.__m70; result in window.M70_RESULT, saved to research/model/pog/m70_app_check.json. */
(async () => {
  const T = SIM_TABLES; if(!T.vision) throw new Error("SIM_TABLES.vision missing");
  const PJ = await (await fetch("research/model/memory/m56_push_app.json?m70=" + Date.now())).json();
  const A_ = SIM_ENGINE, E = SIM_ENGINE, SEEDS = window.M70_SEEDS || 50, D = T.cal.default, CHAIN = 60;
  const OFF3 = {fp_alive: "off", push_assists: "off", vision: "off"}, V63 = Object.assign({}, D, OFF3);
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const R = {source: "research/pog/m70_app_check.js (3 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, replay: {}};
  const fp = (S, n) => { let h = 2166136261 >>> 0; const mix = s => { for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
    drafts.forEach((x, gi) => { for(let i = 0; i < n; i++){ const o = S.run(x, seedOf(gi, i), true); mix(JSON.stringify([o.winner, o.sec, o.kills, o.steps, o.ps])); } }); return h.toString(16); };
  const KNOWN = {default: "cb2982b9", alt: "49a9deb2"};
  for(const k of ["default", "alt"]){ const c = T.cal[k], f = o => fp(new A_.Sim(T.P, Object.assign({}, c, o)), 20);
    const r = R.replay[k] = {"all three off": f(OFF3), "fp_alive only": f({push_assists: "off", vision: "off"}), "push_assists only": f({fp_alive: "off", vision: "off"}), "vision only": f({fp_alive: "off", push_assists: "off"}), "v64 on": f({})};
    r[`off = v63 (${KNOWN[k]})`] = r["all three off"] === KNOWN[k]; window.__m70 = `replay ${k} done`; await yieldNow(); }
  /* winners must not move with vision alone (it is drawn after the game): same winner, length and kills as v63 */
  { let same = 0, n = 0; const a = new A_.Sim(T.P, V63), b = new A_.Sim(T.P, Object.assign({}, D, {fp_alive: "off", push_assists: "off"}));
    drafts.forEach((x, gi) => { for(let i = 0; i < 20; i++){ const p = a.run(x, seedOf(gi, i), true), q = b.run(x, seedOf(gi, i), true); n++; same += p.winner === q.winner && p.sec === q.sec && JSON.stringify(p.kills) === JSON.stringify(q.kills) && JSON.stringify(p.steps) === JSON.stringify(q.steps); } });
    R["vision alone: same winner, length, kills and steps as v63"] = `${same} of ${n}`; }
  /* rules, strict reading (m49) */
  const RK = ["top", "jng", "mid", "bot", "sup"];
  const audit = o => { const C = {}, b = k => { C[k] = (C[k] || 0) + 1; }, st = o.steps;
    for(let j = 1; j < st.length; j++) if(st[j].t < st[j - 1].t) { b("play-by-play out of order"); break; }
    const deadAll = (sd, role, t, excl) => o.DI.some(d => d !== excl && d[0] === sd && d[3] === role && d[1] < t && d[2] >= t + 1);
    st.filter(s => s.kind === "kill").forEach(s => { const sd = SI[s.side], od = 1 - sd; if(deadAll(sd, s.k, s.t)) b("kill by a dead player");
      const own = o.DI.find(d => d[0] === od && d[3] === s.v && Math.floor(d[1]) === s.t); if(deadAll(od, s.v, s.t, own)) b("victim already dead"); });
    st.filter(s => ["dragon", "elder", "baron", "grubs", "herald", "tower", "inhib", "nexus"].includes(s.kind) && s.side).forEach(s => { const sd = SI[s.side];
      if(new Set(o.DI.filter(d => d[0] === sd && d[1] < s.t && d[2] >= s.t + 1).map(d => d[3])).size >= 5) b("taken with all 5 dead: " + s.kind); });
    const ev = k => st.filter(s => s.kind === k), dr = ev("dragon"), el = ev("elder"), ba = ev("baron"), gr = ev("grubs"), he = ev("herald"), so = ev("soul");
    if(dr.length && dr[0].t < 300) b("dragon before 5:00"); const all = [...dr, ...el].sort((a, c) => a.t - c.t);
    for(let j = 1; j < all.length; j++){ const need = all[j - 1].kind === "elder" || so.some(s => s.t <= all[j - 1].t) ? 360 : 300; if(all[j].t - all[j - 1].t < need - 1) b("dragon / Elder inside respawn"); }
    if(gr.length && gr[0].t < 480) b("grubs before 8:00"); if(he.length && he[0].t < 900) b("Herald before 15:00"); if(ba.length && ba[0].t < 1200) b("Baron before 20:00");
    for(let j = 1; j < ba.length; j++) if(ba[j].t - ba[j - 1].t < 359) b("Baron inside respawn");
    for(const sn of ["blue", "red"]){ const ps = RK.map(r => o.ps[sn][r]); if(ps.reduce((a, p) => a + p.k, 0) !== o.kills[SI[sn]]) b("box score kills mismatch"); }
    return C; };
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
  const LB = [[0, 28, "under 28"], [28, 33, "28-33"], [33, 38, "33-38"], [38, 45, "38-45"], [45, 999, "45+"]];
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
  const OBJ51 = new Set(["dragon", "elder", "baron", "herald", "grubs", "tower", "inhib", "nexus"]);
  const kindOf51 = s => s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : /^T3 /.test(s.text) ? "T3" : "outer") : s.kind;
  const row51 = o => {
    const st = o.steps, nx = st.find(s => s.kind === "nexus"); if(!nx) return null;
    const tN = nx.t, w = nx.side, ws = SI[w], os = 1 - ws, lo = w === "blue" ? "red" : "blue";
    const alive = (sd, t) => 5 - Math.min(5, o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]).length);
    const K = st.filter(s => s.kind === "kill" && s.t <= tN), F = [];
    K.forEach(k => { const f = F[F.length - 1]; if(f && k.t - f.t1 <= 20){ f.t1 = k.t; f.n[k.side]++; } else F.push({t0: k.t, t1: k.t, n: {blue: k.side === "blue" ? 1 : 0, red: k.side === "red" ? 1 : 0}}); });
    F.forEach(f => { f.w = f.n.blue > f.n.red ? "blue" : f.n.red > f.n.blue ? "red" : null; });
    const objs = st.filter(s => OBJ51.has(s.kind) && s.side).map(s => [s.t, s.side, kindOf51(s)]);
    const r = {losers_alive: alive(os, tN)}; let wi = -1; F.forEach((f, i) => { if(f.w === w) wi = i; });
    if(wi >= 0){ const f = F[wi], nf = wi + 1 < F.length ? F[wi + 1].t0 : 1e9; let anchor = f.t1, inw = false;
      for(const ob of objs){ if(ob[1] !== w || ob[0] < f.t0) continue; if(ob[0] >= nf || ob[0] - anchor > CHAIN) break; if(ob[2] === "nexus"){ inw = true; break; } anchor = Math.max(anchor, ob[0]); }
      let ab = false; for(let t = Math.floor(f.t1) + 1; t < tN; t++) if(alive(os, t) === 5){ ab = true; break; }
      Object.assign(r, {since_fight: tN - f.t1, in_window: inw, all_back_since: ab}); }
    else Object.assign(r, {since_fight: null, in_window: false, all_back_since: true});
    const openAt = (s, t) => { const ih = objs.filter(b => b[1] === s && b[2] === "inhib" && t - 300 < b[0] && b[0] < t).length, nt = objs.filter(b => b[1] === s && b[2] === "nxt" && t - 180 < b[0] && b[0] < t).length; return ih > 0 && nt >= 2; };
    let op = 0, op5 = 0, t = tN - 1; while(t > 0 && openAt(w, t)){ op++; if(alive(os, t) === 5) op5++; t--; }
    let stall = 0; for(const s of ["blue", "red"]){ const end = tN - (s === w ? op : 0); for(let u = 1; u < end; u++) if(openAt(s, u)) stall++; }
    return Object.assign(r, {open_s: op, open_all5_s: op5, stall_s: stall}); };
  const summ51 = R => { const n = R.length, la = R.map(r => r.losers_alive), op = R.map(r => r.open_s);
    return {games: n, "losers alive at the Nexus (share 0..5)": [0, 1, 2, 3, 4, 5].map(k => r3(la.filter(x => x === k).length / n)),
      "Nexus with all 5 losers alive (share)": r3(la.filter(x => x === 5).length / n),
      "Nexus in a won-fight window (share)": r3(R.filter(r => r.in_window).length / n),
      "losers all back since the winners' last won fight (share)": r3(R.filter(r => r.all_back_since).length / n),
      "s since the winners' last won fight (q10, 25, 50, 75, 90)": qq(R.filter(r => r.since_fight != null).map(r => r.since_fight)),
      "Nexus open s before it fell (q10, 25, 50, 75, 90)": qq(op),
      "Nexus open over 60 / 120 / 180 s (share)": [60, 120, 180].map(c => r3(op.filter(x => x > c).length / n)),
      "open s with all 5 losers alive, games with any (share | q50 of those)": [r3(R.filter(r => r.open_all5_s > 0).length / n), qq(R.filter(r => r.open_all5_s > 0).map(r => r.open_all5_s))],
      "Nexus open earlier without falling: games with any (share | q50 s of those | share over 60 s)": [r3(R.filter(r => r.stall_s > 0).length / n), qq(R.filter(r => r.stall_s > 0).map(r => r.stall_s)), r3(R.filter(r => r.stall_s > 60).length / n)]}; };
  const OPT54 = new Set(["dragon", "elder", "baron", "herald", "grubs", "inhib", "nxt", "nexus"]), OBJ54 = new Set(["dragon", "elder", "baron", "herald", "grubs", "tower", "inhib", "nexus"]);
  const kindOf54 = s => s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : "tower") : s.kind;
  const cases54 = o => {
    const st = o.steps, nx = st.find(s => s.kind === "nexus"), tN = nx ? nx.t : o.sec, wN = nx ? nx.side : o.winner, R = [];
    const dead = (sd, t) => o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]);
    const kills = st.filter(s => s.kind === "kill"), F = [];
    kills.forEach(k => { const f = F[F.length - 1]; if(f && k.t - f.t1 <= 20){ f.t1 = k.t; f.n[k.side]++; } else F.push({t0: k.t, t1: k.t, n: {blue: k.side === "blue" ? 1 : 0, red: k.side === "red" ? 1 : 0}}); });
    F.forEach(f => { f.w = f.n.blue > f.n.red ? "blue" : f.n.red > f.n.blue ? "red" : null; });
    const objs = st.filter(s => OBJ54.has(s.kind) && s.side).map(s => [s.t, s.side, kindOf54(s)]);
    const openAt = (s, t) => objs.some(b => b[1] === s && b[2] === "inhib" && t - 300 < b[0] && b[0] < t) && objs.filter(b => b[1] === s && b[2] === "nxt" && t - 180 < b[0] && b[0] < t).length >= 2;
    F.forEach((f, i) => { if(!f.w) return; const w = f.w, os = 1 - SI[w], nf = i + 1 < F.length ? F[i + 1].t0 : 1e9;
      let anchor = f.t1, end = f.t1, fin = false;
      for(const ob of objs){ if(ob[1] !== w || ob[0] < f.t0) continue; if(ob[0] >= nf || ob[0] - anchor > CHAIN) break; if(ob[2] === "nexus"){ fin = true; break; } anchor = Math.max(anchor, ob[0]); if(OPT54.has(ob[2])) end = Math.max(end, ob[0]); }
      if(fin || !openAt(w, end + 1e-3)) return;
      const bk = dead(os, end).map(d => d[2]).sort((a, b) => a - b), nk = kills.find(k => k.t > end + 1e-3), nfi = F.slice(i + 1).find(g => g.t0 > end);
      let t = end + 1; while(t < tN && openAt(w, t)) t++;
      const out = (wN === w && t >= tN) ? "Nexus fell while open" : t >= tN ? "losers won" : "Nexus closed first";
      R.push({la: 5 - Math.min(5, bk.length), ab: bk.length ? bk[bk.length - 1] - end : 0, next_kill: nk ? nk.t - end : null, next_fight: nfi ? nfi.t0 - end : null,
        nfw: nfi ? (nfi.w === w ? "winners" : nfi.w ? "losers" : "even") : null, out, to_nexus: out === "Nexus fell while open" ? tN - end : null}); });
    return R; };
  const summ54 = R => { const n = R.length, nfw = R.filter(r => r.nfw).map(r => r.nfw), tn = R.filter(r => r.to_nexus != null).map(r => r.to_nexus);
    return {"stops at an open Nexus": n, "losers alive at the stop (share 0..5)": [0, 1, 2, 3, 4, 5].map(k => r3(R.filter(r => r.la === k).length / n)),
      "s until losers all back (q10..90)": qq(R.map(r => r.ab)), "s to the next kill (q10..90)": qq(R.filter(r => r.next_kill != null).map(r => r.next_kill)),
      "s to the next fight (q10..90)": qq(R.filter(r => r.next_fight != null).map(r => r.next_fight)),
      "next fight won by (share: winners, losers, even)": ["winners", "losers", "even"].map(k => r3(nfw.filter(x => x === k).length / Math.max(1, nfw.length))),
      "outcome (share)": Object.fromEntries(["Nexus fell while open", "Nexus closed first", "losers won"].map(k => [k, r3(R.filter(r => r.out === k).length / n)])),
      "s to the Nexus when it fell (q10..90)": qq(tn), "Nexus within 30 / 60 / 120 s of the stop (share of stops)": [30, 60, 120].map(c => r3(tn.filter(x => x <= c).length / n))}; };
  /* the push draws */
  const pushSum = PLs => { const all = PLs.flat(), P = all.filter(L => L.push), n = PLs.length, ends = {};
    P.forEach(L => { ends[L.end] = (ends[L.end] || 0) + 1; });
    return {"checks per game": r3(all.length / n), "pushes per game": r3(P.length / n), "push chance at checks (q10..90)": qq(all.map(L => L.p)),
      "pushes by losers alive at the check (0..5)": [0, 1, 2, 3, 4, 5].map(k => P.filter(L => L.la === k).length),
      "how pushes ended (share)": Object.fromEntries(Object.entries(ends).map(([k, v]) => [k, r3(v / P.length)])),
      "kills per push: attackers | defenders (mean; real m58 0.882 | 0.222)": [r3(P.reduce((a, L) => a + (L.kills ? L.kills[0] : 0), 0) / Math.max(1, P.length)), r3(P.reduce((a, L) => a + (L.kills ? L.kills[1] : 0), 0) / Math.max(1, P.length))],
      "attackers' kills per push (share 0, 1, 2, 3+; real m58 0.703, 0.072, 0.074, 0.152)": [0, 1, 2].map(k => r3(P.filter(L => (L.kills ? L.kills[0] : 0) === k).length / Math.max(1, P.length))).concat([r3(P.filter(L => (L.kills ? L.kills[0] : 0) >= 3).length / Math.max(1, P.length))]),
      "pushes that took the Nexus: s from the last kill to the Nexus (q10..90)": qq(P.filter(L => L.end === "Nexus").map(L => L.len)),
      "real pushes (A1, app copy): s from the last kill to the Nexus (q10..90)": [PJ["real pushes: s from the last kill to the Nexus (21 quantiles)"][2], PJ["real pushes: s from the last kill to the Nexus (21 quantiles)"][5], PJ["real pushes: s from the last kill to the Nexus (21 quantiles)"][10], PJ["real pushes: s from the last kill to the Nexus (21 quantiles)"][15], PJ["real pushes: s from the last kill to the Nexus (21 quantiles)"][18]]}; };
  const run = cal => { const S = new E.Sim(T.P, cal), G = [], K = [], N51 = [], C54 = [], PLs = [], AU = {};
    drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true);
      G.push(game(o)); K.push(kshape(o)); const r = row51(o); if(r) N51.push(r); C54.push(...cases54(o)); PLs.push(o.PL);
      const a = audit(o); for(const k in a) AU[k] = (AU[k] || 0) + a[k]; } });
    return {games: summ(G), "kill shape": ksum(K), "rules, strict reading (count)": AU, "Nexus readings (m51)": summ51(N51), "stops at an open Nexus (m54)": summ54(C54), "push draws": pushSum(PLs)}; };

  /* 2. rules and shape */
  for(const [nm, cal] of [["v63", V63], ["v64", D]]){ R[nm] = run(cal); window.__m70 = `shape ${nm} done`; await yieldNow(); }
  /* 3. ratings, box score and assists */
  const R5 = ["top", "jng", "mid", "bot", "sup"], BANDS = [[0, 10], [10, 15], [15, 20], [20, 25], [25, 30], [30, 35], [35, 99]];
  const pctIn = (q, s) => { if(s <= q[0]) return 0; if(s >= q[q.length - 1]) return 100; let i = 0; while(q[i + 1] < s) i++; const lo = q[i], hi = q[i + 1]; return i + (hi > lo ? (s - lo) / (hi - lo) : 0.5); };
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length, r2 = x => Math.round(x * 100) / 100;
  const box = async (cal, tag) => { const S = new E.Sim(T.P, cal), B = {}, AB = BANDS.map(() => ({n: 0, a: 0, bot: 0}));
    for(let gi = 0; gi < drafts.length; gi++){ for(let i = 0; i < SEEDS; i++){ const o = S.run(drafts[gi], seedOf(gi, i), true), mins = o.sec / 60;
        for(const s of ["blue", "red"]) for(const r of R5){ const e = o.ps[s][r], st = {k: e.k, d: e.d, a: e.a, kp: e.kp, dmgS: e.dmgS, csd: e.csd, vpm: e.vis / Math.max(1, mins)};
          const key = `${r} ${s === o.winner ? "won" : "lost"}`, b = B[key] = B[key] || {n: 0, app: [], box: [0, 0, 0, 0, 0, 0, 0]};
          b.n++; b.app.push(E.pogRating(T, r, st)); ["k", "d", "a", "kp", "dmgS", "csd", "vpm"].forEach((c, j) => { b.box[j] += st[c]; }); }
        for(const e of o.steps){ if(e.kind !== "kill") continue; const m = e.t / 60, bi = BANDS.findIndex(([lo, hi]) => m >= lo && m < hi); if(bi < 0) continue; const ast = e.ast || [];
          AB[bi].n++; AB[bi].a += ast.length; AB[bi].bot += (e.k === 3) + ast.includes(3); } }
      window.__m70 = `${tag} box ${gi + 1}/${drafts.length}`; await yieldNow(); }
    const out = {"by role and result": {}, "assists by band (kills, assists per kill, ADC involvement)": {}};
    for(const r of R5) for(const res of ["won", "lost"]){ const b = B[`${r} ${res}`]; out["by role and result"][`${r} ${res}`] = {"app rating mean": r2(mean(b.app)), "share under 3": r3(b.app.filter(x => x < 3).length / b.n),
      "box score mean (k, d, a, kp, dmgS, csd15, vspm)": b.box.map(x => r3(x / b.n))}; }
    BANDS.forEach(([lo, hi], i) => { const b = AB[i]; out["assists by band (kills, assists per kill, ADC involvement)"][`${lo}-${hi < 99 ? hi : ""} min`] = [b.n, r3(b.a / b.n), r3(b.bot / b.n)]; });
    return out; };
  R["box, ratings and assists"] = {v63: await box(V63, "v63"), v64: await box(D, "v64")};
  window.M70_RESULT = R; window.__m70 = "done"; return "done";
})();
