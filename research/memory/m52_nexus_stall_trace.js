/* Why an open Nexus stands in v58 (1 Dec 2026 AEST; Luke: "Yes, trace it", after m51: the Nexus stood open without falling in 10.9% of
   sim games against 1.0% real). Read through a copy of the app engine that logs every window step (won-fight windows and outside-window
   chains): the moment, players alive, what is up, stage 1's take chance and its draw, stage 2's pick and the Nexus's share of it, and
   which check ended the step. 72 Worlds drafts x SEEDS (window.M52_SEEDS, default 50; seeds as m50 / m51), default cal (v58).
   A stall = a stretch of seconds a side's Nexus stood open (m51's rule) that ends without the Nexus. For each stall: how it opened (the
   structure that opened it, taken in a window step or not), and every window step of that side while it stood open with the Nexus up,
   by outcome:
     reset           stage 1 drew "stop" (with its chance)
     other pick      stage 2 picked another objective (with the Nexus's share)
     after all back  the Nexus was picked but its drawn time fell after the losers were all back
     structure rule  the Nexus (or the picked structure) not hittable at its drawn second
     all dead        the winners all dead at the drawn second
     8-step cap      the window's 8th step was a take
   plus stalls with no window step while the Nexus stood open. Also all windows that reach an open Nexus (stall or not), for scale.
   Openings (as m52_nexus_open_real.py): at the structure that opened each Nexus, players alive on each side, seconds until the losers
   are all back, and whether the Nexus fell while it stood open, by losers alive (the copy also returns its death log).
   Pasted into a tab of the app served locally. Results copied to research/model/memory/m52_nexus_stall_trace.json. */
(async () => {
  let src = await (await fetch("js/sim-engine.js?m52=" + Date.now())).text();
  const rep = (a, b, n0) => { const n = src.split(a).length - 1; if(n !== (n0 || 1)) throw new Error(`patch hit ${n}x: ${a}`); src = src.split(a).join(b); };
  const L = "window.M52_LOG";
  rep("if(!up.length) break;", `if(!up.length) break; const _S = {t: ta, tf, w, out: !!outside, j, j0, nx: !!A.nexus, alive: [ownA, enA], up: up.join(","), res: "took"}; ${L}.push(_S);`);
  rep("if(rng.random() >= sig(x1)) break;", "_S.p = sig(x1); if(rng.random() >= _S.p){ _S.res = \"reset\"; break; }");
  rep("const k = rng.pick(up, norm(u.map(v => Math.exp(v - mx))));", "const _pr = norm(u.map(v => Math.exp(v - mx))), k = rng.pick(up, _pr); _S.k = k; _S.pN = up.includes(\"nexus\") ? _pr[up.indexOf(\"nexus\")] : null;");
  rep("if(k === \"nxt\" && !(dnT && nxLeft(w, tk) > 0)) break;", "_S.tk = tk; if(k === \"nxt\" && !(dnT && nxLeft(w, tk) > 0)){ _S.res = \"structure rule\"; break; }");
  rep("if(k === \"nexus\" && !(dnT && nxStanding(w, tk) === 0)) break;", "if(k === \"nexus\" && !(dnT && nxStanding(w, tk) === 0)){ _S.res = \"structure rule\"; break; }");
  rep("inhibBack[w][li] <= tk)) break; }", "inhibBack[w][li] <= tk)){ _S.res = \"structure rule\"; break; } }");
  rep("if(TR && allDeadAt(w, tk)) break;", "_S.tk = tk; if(TR && allDeadAt(w, tk)){ _S.res = \"all dead\"; break; }");
  rep("if(k === \"nexus\"){ const allBack = back.length ? back[back.length - 1] : ta;\n          if(tk >= allBack) break;", "if(k === \"nexus\"){ const allBack = back.length ? back[back.length - 1] : ta;\n          if(tk >= allBack){ _S.res = \"after all back\"; _S.allBack = allBack; break; }");
  rep("if(cur > 0 && tk <= cur){ tk = EG ? gapAfter(\"structure\", w) : cur + 1; if(tk >= allBack) break;", "if(cur > 0 && tk <= cur){ tk = EG ? gapAfter(\"structure\", w) : cur + 1; if(tk >= allBack){ _S.res = \"after all back\"; _S.allBack = allBack; break; }");
  rep("if(SR && (nxStanding(w, tk) > 0 || ![0, 1, 2].some(li => inhibDown(w, li, tk)))) break; }", "if(SR && (nxStanding(w, tk) > 0 || ![0, 1, 2].some(li => inhibDown(w, li, tk)))){ _S.res = \"structure rule\"; break; } }");
  rep("capped, steps:", "capped, DI, steps:"); rep("window.SIM_ENGINE =", "window.M52_ENG =");
  window.M52_LOG = []; new Function(src)();
  const E = window.M52_ENG, A_ = SIM_ENGINE, T = SIM_TABLES, D = T.cal.default, SEEDS = window.M52_SEEDS || 50;
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"}, SI = {blue: 0, red: 1};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const QS = [.1, .25, .5, .75, .9], r3 = x => Math.round(x * 1000) / 1000;
  const qq = a => { if(!a.length) return null; a = a.slice().sort((x, y) => x - y); return QS.map(q => { const x = q * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 100) / 100; }); };
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => A_.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  /* the copy must give the app's games */
  let same = 0, nn = 0; const A0 = new A_.Sim(T.P, D), S0 = new E.Sim(T.P, D);
  drafts.slice(0, 12).forEach((x, gi) => { for(let i = 0; i < 5; i++){ const a = A0.run(x, seedOf(gi, i), true), b = S0.run(x, seedOf(gi, i), true); nn++;
    if(JSON.stringify([a.winner, a.sec, a.kills, a.steps]) === JSON.stringify([b.winner, b.sec, b.kills, b.steps])) same++; } });
  const kindOf = s => s.kind === "tower" ? (s.text === "nexus tower" ? "nxt" : "tower") : s.kind;
  const C = {}, bump = (k, n = 1) => { C[k] = (C[k] || 0) + n; };
  const P = {reset: [], other: [], "pN when other": []}, EX = [];
  const OPN = []; let games = 0, stallGames = 0, stalls = 0, nxSteps = 0, nxStepsTook = 0;
  const S = new E.Sim(T.P, D);
  drafts.forEach((x, gi) => { for(let i = 0; i < SEEDS; i++){
    window.M52_LOG = []; const o = S.run(x, seedOf(gi, i), true), LOG = window.M52_LOG; games++;
    const st = o.steps, nx = st.find(s => s.kind === "nexus"), tN = nx ? nx.t : o.sec;
    const objs = st.filter(s => s.side && ["tower", "inhib"].includes(s.kind)).map(s => [s.t, s.side, kindOf(s)]);
    const openAt = (s, t) => objs.some(b => b[1] === s && b[2] === "inhib" && t - 300 < b[0] && b[0] < t) && objs.filter(b => b[1] === s && b[2] === "nxt" && t - 180 < b[0] && b[0] < t).length >= 2;
    /* every window step with the Nexus up, for scale */
    LOG.filter(s => s.nx).forEach(s => { nxSteps++; if(s.res === "took" && s.k === "nexus") nxStepsTook++; bump(`steps with the Nexus up: ${s.res === "took" ? (s.k === "nexus" ? "took the Nexus" : "took another") : s.res}`); });
    let any = false;
    for(const sd of ["blue", "red"]){
      let a = null;
      for(let t = 1; t <= tN + 1; t++){
        const op = t <= tN && openAt(sd, t) && !(nx && nx.side === sd && t >= tN - 0);
        if(op && a == null) a = t;
        if(!op && a != null){ const b = t - 1;
          const fell = nx && nx.side === sd && b >= tN - 1;
          { const os = 1 - SI[sd], opT = objs.filter(z => z[1] === sd && (z[2] === "inhib" || z[2] === "nxt") && z[0] < a).pop()[0], dead = (x, u) => o.DI.filter(q => q[0] === x && q[1] <= u && u < q[2]);
            const bk = dead(os, opT).map(q => q[2]).sort((p_, q_) => p_ - q_); OPN.push({la: 5 - Math.min(5, bk.length), wa: 5 - Math.min(5, dead(SI[sd], opT).length), ab: bk.length ? bk[bk.length - 1] - opT : 0, fell: !!fell}); }
          if(!fell){ stalls++; any = true; bump("stall seconds", b - a + 1);
            const opener = objs.filter(z => z[1] === sd && z[0] < a && a - 2 <= z[0]).pop();
            const inWin = opener && LOG.some(s => s.w === SI[sd] && s.res !== "reset" && s.tk != null && Math.abs(s.tk - opener[0]) < 2);
            bump(`opened by: ${opener ? opener[2] : "?"} ${inWin ? "in a window step" : "outside window steps (base push)"}`);
            const W = LOG.filter(s => s.w === SI[sd] && s.nx && s.t >= a - 1 && s.t <= b);
            if(!W.length) bump("stalls with no window step while the Nexus was up");
            else { const f = W[0]; bump(`stalls, first step with the Nexus up: ${f.res === "took" ? (f.k === "nexus" ? "took the Nexus (time drawn late)" : "other pick") : f.res}${f.out ? " (outside chain)" : ""}`);
              if(f.res === "reset") P.reset.push(f.p); if(f.res === "took" && f.k !== "nexus"){ P.other.push(f.k); P["pN when other"].push(f.pN); }
              if(W.length > 1) bump("stalls with 2+ steps while the Nexus was up");
              if(EX.length < 8) EX.push({gi, seed: seedOf(gi, i), side: sd, open: [a, b], steps: W.map(s => ({t: Math.round(s.t), j: s.j, out: s.out, alive: s.alive, up: s.up, p: s.p && r3(s.p), k: s.k, pN: s.pN && r3(s.pN), tk: s.tk && Math.round(s.tk), res: s.res, allBack: s.allBack && Math.round(s.allBack)}))}); }
            /* why the step that opened it did not go on */
            const last = LOG.filter(s => s.w === SI[sd] && s.t <= a && s.t >= a - 120).pop();
            if(last && !W.length) bump(`no step while up: last step before (within 120 s): ${last.res === "took" ? "took " + last.k + (last.j === last.j0 + 7 ? " (8-step cap)" : "") : last.res}`);
          }
          a = null; } } }
    if(any) stallGames++; } });
  const cnt = a => { const o = {}; a.forEach(k => { o[k] = (o[k] || 0) + 1; }); return o; };
  const out = {source: "research/memory/m52_nexus_stall_trace.js (1 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, "copy = app engine (games)": `${same} / ${nn}`,
    games, "games with a stall (share)": r3(stallGames / games), stalls, counts: C,
    "window steps with the Nexus up: share taking the Nexus": r3(nxStepsTook / nxSteps),
    "stage 1 take chance at first-step resets (q10..90)": qq(P.reset), "other picks (first step)": cnt(P.other), "Nexus share when another was picked (q10..90)": qq(P["pN when other"].filter(v => v != null)),
    examples: EX};
  const n = OPN.length, la = OPN.map(r => r.la);
  out.openings = {openings: n, "Nexus fell while open (share)": r3(OPN.filter(r => r.fell).length / n), "losers alive at the opener (share 0..5)": [0, 1, 2, 3, 4, 5].map(k => r3(la.filter(x => x === k).length / n)),
    "Nexus fell while open, by losers alive 0..5 (openings, share)": [0, 1, 2, 3, 4, 5].map(k => { const R_ = OPN.filter(r => r.la === k); return [R_.length, r3(R_.filter(r => r.fell).length / Math.max(1, R_.length))]; }),
    "s until losers all back at the opener (q10..90)": qq(OPN.map(r => r.ab)), "winners alive at the opener (share 0..5)": [0, 1, 2, 3, 4, 5].map(k => r3(OPN.filter(r => r.wa === k).length / n))};
  window.M52_RESULT = out; return "done";
})();
