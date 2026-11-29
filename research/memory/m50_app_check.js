/* v58 check: open-base finishing (A + B) and take rules (29 Nov 2026 AEST; research/memory/open-base-plan.md, kill-shape-plan.md; Luke:
   "All, build, test commit push"). Pasted into a tab of the app served locally, after the build.
   1. Replay: fingerprints over 72 Worlds drafts x 20 seeds, default and alt cal: v58 with open_window, open_fights and take_rules "off" =
      the v57 engine (research/local/memory/sim-engine_v57.js, loaded as a second copy); then with fight_follow off too = v56 (49dfd519 /
      2b334624, m40), structure_rules off too = v55 (f86fb56 / f19b0453), fight_window off too = v54 (cb7225e9 / c993b12b).
   2. Rules (m49's audit, strict reading: dead for the whole second) on v58 and v57: monsters before they spawn, objectives taken with all 5
      dead, kills / assists by dead players, play-by-play order, box score; and m27's base rules (in m30's measures).
   3. Shape, v58 v v57 (72 x SEEDS, window.M50_SEEDS default 50): m30's measures, kill shape (m47), the Nexus share of open-base won fights.
   4. Luke's games: HLE v DK game 1 (seed 3922019412138416) and T1 v TES game 2 (seed 3187772510790416), v58 v v57.
   Read through a copy of the app engine that only also returns its death log with roles (checked = the app engine).
   Results copied to research/model/memory/m50_app_check.json. */
(async () => {
  const T = SIM_TABLES; if(!T.open) throw new Error("SIM_TABLES.open missing: tables not written");
  let src = await (await fetch("js/sim-engine.js?m50=" + Date.now())).text(), old = await (await fetch("research/local/memory/sim-engine_v57.js?m50=" + Date.now())).text();
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("DI.push([o, tk, respawn[o][v]]);", "DI.push([o, tk, respawn[o][v], v]);", 3);
  rep("capped, steps:", "capped, DI, steps:"); rep("window.SIM_ENGINE =", "window.M50_ENG =");
  new Function(src)(); new Function(old.replace("window.SIM_ENGINE =", "window.M50_V57 ="))();
  const E = window.M50_ENG, A_ = SIM_ENGINE, V57 = window.M50_V57, SEEDS = window.M50_SEEDS || 50, D = T.cal.default, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const fp = (S, n) => { let h = 2166136261 >>> 0; const mix = s => { for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
    drafts.forEach((x, gi) => { for(let i = 0; i < n; i++){ const o = S.run(x, seedOf(gi, i), true); mix(JSON.stringify([o.winner, o.sec, o.kills, o.steps, o.ps])); } }); return h.toString(16); };
  const OFF = {open_window: "off", open_fights: "off", take_rules: "off"};
  const R = {drafts: drafts.length, seeds: SEEDS, replay: {}};
  for(const k of ["default", "alt"]){ const c = T.cal[k], off = Object.assign({}, c, OFF);
    const r = R.replay[k] = {"v58 off": fp(new A_.Sim(T.P, off), 20), "v57 engine": fp(new V57.Sim(T.P, c), 20),
      "+ fight_follow off": fp(new A_.Sim(T.P, Object.assign({}, off, {fight_follow: "off"})), 20), "v56 (m40)": k === "default" ? "49dfd519" : "2b334624",
      "+ structure_rules off": fp(new A_.Sim(T.P, Object.assign({}, off, {fight_follow: "off", structure_rules: "off"})), 20), "v55 (m27)": k === "default" ? "f86fb56" : "f19b0453",
      "+ fight_window off": fp(new A_.Sim(T.P, Object.assign({}, off, {fight_follow: "off", structure_rules: "off", fight_window: "off"})), 20), "v54 (m22)": k === "default" ? "cb7225e9" : "c993b12b",
      "v58 on": fp(new A_.Sim(T.P, c), 20)};
    r["off = v57"] = r["v58 off"] === r["v57 engine"]; r["= v56"] = r["+ fight_follow off"] === r["v56 (m40)"]; r["= v55"] = r["+ structure_rules off"] === r["v55 (m27)"]; r["= v54"] = r["+ fight_window off"] === r["v54 (m22)"]; }
  let same = 0, nn = 0; const Ae = new A_.Sim(T.P, D), Be = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = Ae.run(x, seedOf(gi, i), true), b = Be.run(x, seedOf(gi, i), true); nn++; if(JSON.stringify([a.winner, a.sec, a.kills, a.steps, a.ps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps, b.ps])) same++; } });
  R["measuring copy = app engine, v58 on (games)"] = [same, nn];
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
  const nexusOpen = (o, acc) => (o.windows || []).filter(w => !w.outside && w.left != null).forEach(w => { const A = acc[w.left] = acc[w.left] || [0, 0]; A[0]++; if(w.took.includes("nexus")) A[1]++; });
  const run = cal => { const S = new E.Sim(T.P, cal), G = [], K = [], nx = {}, AU = {}; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){ const o = S.run(x, seedOf(gi, i), true); G.push(game(o)); K.push(kshape(o)); nexusOpen(o, nx);
      const a = audit(o); for(const k in a) AU[k] = (AU[k] || 0) + a[k]; } });
    const out = summ(G); out["kill shape"] = ksum(K); out["rules, strict reading (count)"] = AU;
    out["Nexus share of open-base won fights by structures left (fights, share)"] = Object.fromEntries(Object.entries(nx).map(([k, v]) => [k, [v[0], r3(v[1] / v[0])]]));
    return out; };
  R.v57 = run(Object.assign({}, D, OFF)); R.v58 = run(D);
  const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const ex = (b, r, bc, rc, seed) => { const x = A_.inputs(T, b, r, bc, rc).x; return Object.fromEntries([["v57", OFF], ["v58", {}]].map(([k, c]) => { const o = new A_.Sim(T.P, Object.assign({}, D, c)).run(x, seed, true);
    return [k, {winner: o.winner, len: mmss(o.sec), kills: o.kills, base: o.steps.filter(s => ["inhib", "nexus"].includes(s.kind) || (s.kind === "tower" && (s.text === "nexus tower" || /^T3 /.test(s.text)))).map(s => `${mmss(s.t)} ${s.side} ${s.text}`)}]; })); };
  R["HLE v DK game 1 (seed 3922019412138416)"] = ex("HLE", "DK", {top: "Gnar", jng: "Lee Sin", mid: "Orianna", bot: "Lucian", sup: "Alistar"}, {top: "Ornn", jng: "Qiyana", mid: "Syndra", bot: "Kai'Sa", sup: "Renata Glasc"}, 3922019412138416);
  R["T1 v TES game 2 (seed 3187772510790416)"] = ex("T1", "TES", {top: "Jayce", jng: "Jarvan IV", mid: "Viktor", bot: "Xayah", sup: "Poppy"}, {top: "K'Sante", jng: "Pantheon", mid: "Syndra", bot: "Kalista", sup: "Seraphine"}, 3187772510790416);
  window.M50_RESULT = R; return "done";
})();
