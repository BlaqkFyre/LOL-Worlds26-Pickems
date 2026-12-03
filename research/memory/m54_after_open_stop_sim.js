/* After a window stops at an open Nexus, sim side (1 Dec 2026 AEST; Luke: "Yes, measure it"). m54_after_open_stop.py's readings on the
   app's play-by-play: 72 Worlds drafts x SEEDS (window.M54_SEEDS, default 50; seeds as m50-m52), v58 and v57 (open_window, open_fights,
   take_rules "off"), default cal, through a copy of the app engine that only also returns its death log ([victim side, time, back]).
   Fights: kills under 20 s apart, more kills wins; the window: the winners' objectives in a 60 s chain until the next fight; it ends at
   its last objective (dragon, Elder, Baron, Herald, grubs, inhibitor, nexus tower), else the fight's last kill. Cases: windows that end
   without the Nexus while the winners' Nexus stands open (an inhibitor down under 300 s, two nexus towers down under 180 s). From then:
   losers / winners alive, seconds until the losers are all back, the next kill, the next fight (start, who won), and the outcome (the
   Nexus fell while still open, the Nexus closed first, the losers won).
   Pasted into a tab of the app served locally. Results copied to research/model/memory/m54_after_open_stop_sim.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m54=" + Date.now())).text();
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  rep("capped, steps:", "capped, DI, steps:"); rep("window.SIM_ENGINE =", "window.M54_ENG =");
  new Function(src)();
  const E = window.M54_ENG, A_ = SIM_ENGINE, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M54_SEEDS || 50, CHAIN = 60;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  let same = 0, nn = 0; const A0 = new A_.Sim(T.P, D), S0 = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A0.run(x, seedOf(gi, i), true), b = S0.run(x, seedOf(gi, i), true); nn++;
    if(JSON.stringify([a.winner, a.sec, a.kills, a.steps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps])) same++; } });
  const OPT = new Set(["dragon", "elder", "baron", "herald", "grubs", "inhib", "nxt", "nexus"]), OBJ = new Set(["dragon", "elder", "baron", "herald", "grubs", "tower", "inhib", "nexus"]);
  const kindOf = s => s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : "tower") : s.kind;
  const cases = o => {
    const st = o.steps, nx = st.find(s => s.kind === "nexus"), tN = nx ? nx.t : o.sec, wN = nx ? nx.side : o.winner, R = [];
    const dead = (sd, t) => o.DI.filter(d => d[0] === sd && d[1] <= t && t < d[2]);
    const kills = st.filter(s => s.kind === "kill"), F = [];
    kills.forEach(k => { const f = F[F.length - 1]; if(f && k.t - f.t1 <= 20){ f.t1 = k.t; f.n[k.side]++; } else F.push({t0: k.t, t1: k.t, n: {blue: k.side === "blue" ? 1 : 0, red: k.side === "red" ? 1 : 0}}); });
    F.forEach(f => { f.w = f.n.blue > f.n.red ? "blue" : f.n.red > f.n.blue ? "red" : null; });
    const objs = st.filter(s => OBJ.has(s.kind) && s.side).map(s => [s.t, s.side, kindOf(s)]);
    const openAt = (s, t) => objs.some(b => b[1] === s && b[2] === "inhib" && t - 300 < b[0] && b[0] < t) && objs.filter(b => b[1] === s && b[2] === "nxt" && t - 180 < b[0] && b[0] < t).length >= 2;
    F.forEach((f, i) => { if(!f.w) return; const w = f.w, os = 1 - SI[w], nf = i + 1 < F.length ? F[i + 1].t0 : 1e9;
      let anchor = f.t1, end = f.t1, fin = false;
      for(const ob of objs){ if(ob[1] !== w || ob[0] < f.t0) continue; if(ob[0] >= nf || ob[0] - anchor > CHAIN) break; if(ob[2] === "nexus"){ fin = true; break; } anchor = Math.max(anchor, ob[0]); if(OPT.has(ob[2])) end = Math.max(end, ob[0]); }
      if(fin || !openAt(w, end + 1e-3)) return;
      const bk = dead(os, end).map(d => d[2]).sort((a, b) => a - b), nk = kills.find(k => k.t > end + 1e-3), nfi = F.slice(i + 1).find(g => g.t0 > end);
      let t = end + 1; while(t < tN && openAt(w, t)) t++;
      const out = (wN === w && t >= tN) ? "Nexus fell while open" : t >= tN ? "losers won" : "Nexus closed first";
      R.push({la: 5 - Math.min(5, bk.length), ab: bk.length ? bk[bk.length - 1] - end : 0, next_kill: nk ? nk.t - end : null, next_fight: nfi ? nfi.t0 - end : null,
        nfw: nfi ? (nfi.w === w ? "winners" : nfi.w ? "losers" : "even") : null, out, to_nexus: out === "Nexus fell while open" ? tN - end : null}); });
    return R; };
  const summ = R => { const n = R.length, nfw = R.filter(r => r.nfw).map(r => r.nfw), tn = R.filter(r => r.to_nexus != null).map(r => r.to_nexus);
    return {"stops at an open Nexus": n, "per game": r3(n / (drafts.length * SEEDS)), "losers alive at the stop (share 0..5)": [0, 1, 2, 3, 4, 5].map(k => r3(R.filter(r => r.la === k).length / n)),
      "s until losers all back (q10..90)": qq(R.map(r => r.ab)), "s to the next kill (q10..90)": qq(R.filter(r => r.next_kill != null).map(r => r.next_kill)),
      "s to the next fight (q10..90)": qq(R.filter(r => r.next_fight != null).map(r => r.next_fight)),
      "next fight won by (share: winners, losers, even)": ["winners", "losers", "even"].map(k => r3(nfw.filter(x => x === k).length / Math.max(1, nfw.length))),
      "outcome (share)": Object.fromEntries(["Nexus fell while open", "Nexus closed first", "losers won"].map(k => [k, r3(R.filter(r => r.out === k).length / n)])),
      "s to the Nexus when it fell (q10..90)": qq(tn), "Nexus within 30 / 60 / 120 s of the stop (share of stops)": [30, 60, 120].map(c => r3(tn.filter(x => x <= c).length / n))}; };
  const run = cal => { const S = new E.Sim(T.P, cal), R = []; drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++) R.push(...cases(S.run(x, seedOf(gi, i), true))); }); return summ(R); };
  const out = {source: "research/memory/m54_after_open_stop_sim.js (1 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, "copy = app engine (games)": `${same} / ${nn}`};
  out.v58 = run(D); out.v57 = run(Object.assign({}, D, {open_window: "off", open_fights: "off", take_rules: "off"}));
  window.M54_RESULT = out; return "done";
})();
