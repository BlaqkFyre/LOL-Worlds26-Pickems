/* m61: where the v59 push loses its kills (3 Dec 2026 AEST; Luke: "Yes, run m61"). A measurement only: no app file changes.
   The gap (m60 app check v m58): attackers' kills per push 0.617 v 0.882 real, defenders' 0.141 v 0.222.
   Loaded into a tab of the app served locally (fetch + eval). It loads a second copy of js/sim-engine.js with bookkeeping added
   (string replaces below, no draw changed), checks that copy replays the app engine exactly, then plays 72 Worlds drafts x SEEDS
   (window.M61_SEEDS, default 50; m60's seeds and default cal) and logs, per push:
     drawn   kills drawn by each side (the Poisson counts, before any drop)
     mi      the sum of the stretch means MU(b) - MU(a) the counts were drawn from
     muL     the fit's mean for the whole push, MU(L) at the push's own length and inputs (what m58 fits to real pushes)
     mu0     MU(0): the part of MU(L) the stretches never draw (the first stretch starts at MU(0), not 0)
     drops   kills drawn but not placed: "past" (moved past the take by the event-gap shift), "noVictim" (no one alive on the
             victims' side at that second), "noKiller" (no one alive on the killers' side)
     kt, dak kept kills' times (share of the push) and defenders alive at each attackers' kill
   Progress in window.__m61; result in window.M61_RESULT, copied to research/model/memory/m61_push_kills_check.json. */
(async () => {
  const T = SIM_TABLES; if(!T.nexus_push) throw new Error("SIM_TABLES.nexus_push missing");
  const src = await (await fetch("js/sim-engine.js?m61=" + Date.now())).text();
  const REP = [
    ["window.SIM_ENGINE =", "window.M61_ENGINE ="],
    ["let ta = t1, kT = t1; L.kills = [0, 0];",
     "let ta = t1, kT = t1; L.kills = [0, 0]; L.dr = [0, 0]; L.mi = [0, 0]; L.drop = {past: [0, 0], noVictim: [0, 0], noKiller: [0, 0]}; L.kt = []; L.dak = [];"],
    ["const n = rng.poisson(Math.max(0, MU(C, b - t1) - MU(C, a - t1)));",
     "const n = rng.poisson(Math.max(0, MU(C, b - t1) - MU(C, a - t1))); L.dr[s === w ? 0 : 1] += n; L.mi[s === w ? 0 : 1] += Math.max(0, MU(C, b - t1) - MU(C, a - t1));"],
    ["if(t >= b) continue; }", "if(t >= b){ L.drop.past[s === w ? 0 : 1]++; continue; } }"],
    ["if(!aliveV.length || !aliveK.length) continue;",
     "if(!aliveV.length || !aliveK.length){ L.drop[!aliveV.length ? \"noVictim\" : \"noKiller\"][s === w ? 0 : 1]++; continue; } if(s === w) L.dak.push(aliveV.length); L.kt.push([t, s === w ? 0 : 1]);"],
    ["L.len = ta - t1;",
     "L.len = ta - t1; if(PK){ L.muL = [MU(PK.att, L.len), MU(PK.def, L.len)]; L.mu0 = [MU(PK.att, 0), MU(PK.def, 0)]; L.enA = enA; L.ownA = ownA; }"]];
  let s2 = src; for(const [a, b] of REP){ if(s2.split(a).length !== 2) throw new Error("not unique: " + a); s2 = s2.replace(a, b); }
  new Function(s2)();
  const A_ = SIM_ENGINE, M = window.M61_ENGINE, SEEDS = window.M61_SEEDS || 50, D = T.cal.default;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return r3(a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)); }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const R = {source: "research/memory/m61_push_kills_check.js (3 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, cal: "default", "push table": T.nexus_push.source};
  /* 1. the bookkeeping copy replays the app engine (72 x 20, default cal) */
  const fp = (S, n) => { let h = 2166136261 >>> 0; const mix = s => { for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } };
    drafts.forEach((x, gi) => { for(let i = 0; i < n; i++){ const o = S.run(x, seedOf(gi, i), true); mix(JSON.stringify([o.winner, o.sec, o.kills, o.steps, o.ps])); } }); return h.toString(16); };
  const fa = fp(new A_.Sim(T.P, D), 20), fb = fp(new M.Sim(T.P, D), 20);
  R.replay = {"app engine": fa, "bookkeeping copy": fb, same: fa === fb, "m60 v59 on (default)": "162e755", "= m60": fa === "162e755"};
  window.__m61 = "replay done"; await yieldNow();
  /* 2. every push */
  const S = new M.Sim(T.P, D), P = [];
  for(let gi = 0; gi < drafts.length; gi++){ for(let i = 0; i < SEEDS; i++){ const o = S.run(drafts[gi], seedOf(gi, i), true); (o.PL || []).forEach(L => { if(L.push) P.push(L); }); }
    window.__m61 = `games ${gi + 1}/${drafts.length}`; await yieldNow(); }
  const sumS = (L, k, j) => L.drop[k][j];
  const block = Q => { const o = {pushes: Q.length};
    ["attackers", "defenders"].forEach((nm, j) => { const n = Q.length || 1;
      o[nm] = {"kept per push": r3(mean(Q.map(L => L.kills[j]))), "drawn per push": r3(mean(Q.map(L => L.dr[j]))), "stretch means (sum) per push": r3(mean(Q.map(L => L.mi[j]))),
        "fit MU(L) per push": r3(mean(Q.map(L => L.muL[j]))), "MU(0) per push (never drawn)": r3(mean(Q.map(L => L.mu0[j]))),
        "dropped per push: past the take | no victim alive | no killer alive": ["past", "noVictim", "noKiller"].map(k => r3(Q.reduce((x, L) => x + sumS(L, k, j), 0) / n))}; });
    return o; };
  R["all pushes"] = block(P);
  R["by defenders alive at t1 (0..5)"] = Object.fromEntries([0, 1, 2, 3, 4, 5].map(k => [k, block(P.filter(L => L.enA === k))]));
  R["defenders alive at t1, sim pushes (share 0..5; real m58 0.355, 0.283, 0.164, 0.09, 0.108, 0)"] = [0, 1, 2, 3, 4, 5].map(k => r3(mean(P.map(L => L.enA === k ? 1 : 0))));
  const sh = (f, j) => [0, 1, 2].map(k => r3(mean(P.map(L => f(L)[j] === k ? 1 : 0)))).concat([r3(mean(P.map(L => f(L)[j] >= 3 ? 1 : 0)))]);
  R["attackers' kills per push, share 0, 1, 2, 3+ (real m58 0.703, 0.072, 0.074, 0.152)"] = {kept: sh(L => L.kills, 0), drawn: sh(L => L.dr, 0)};
  R["push length s (q10..90)"] = qq(P.map(L => L.len));
  R["kept attackers' kill times, share of the push (q10..90; real m58 0.471, 0.625, 0.748, 0.85, 0.923)"] = qq(P.flatMap(L => L.kt.filter(k => k[1] === 0 && L.len > 0).map(k => Math.min(1, (k[0] - L.t1) / L.len))));
  R["defenders alive at each kept attackers' kill (share 1..5; real m58 0.14, 0.247, 0.281, 0.235, 0.097)"] = [1, 2, 3, 4, 5].map(k => r3(mean(P.flatMap(L => L.dak.map(a => a === k ? 1 : 0)))));
  R["check: kept = drawn - drops, every push"] = P.every(L => [0, 1].every(j => L.kills[j] === L.dr[j] - L.drop.past[j] - L.drop.noVictim[j] - L.drop.noKiller[j]));
  window.M61_RESULT = R; window.__m61 = "done"; return "done";
})();
