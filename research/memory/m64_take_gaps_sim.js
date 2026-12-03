/* m64, the sim side (3 Dec 2026 AEST; Luke: "research 1 2 3 and fix what you can", item 2): time between a team's back-to-back
   objective takes in the app engine, by the same pair classes as research/memory/m64_take_gaps.py (real gol.gg timelines).
   Loaded into a tab of the app served locally (fetch + eval). 72 Worlds drafts x SEEDS (window.M64_SEEDS, default 50; m60's seeds),
   default cal (v62) and dragon_rift "off" (v61). Result in window.M64_RESULT, added to research/model/memory/m64_take_gaps.json
   as "sim, v62" / "sim, v61". */
(async () => {
  const T = SIM_TABLES, E = SIM_ENGINE, SEEDS = window.M64_SEEDS || 50, D = T.cal.default, CHAIN = 60, QS = [.1, .25, .5, .75, .9];
  const MAP = {TOP: "top", JGL: "jng", MID: "mid", ADC: "bot", SUP: "sup"};
  const seedOf = (gi, i) => 1099511627776 + ((gi + 1) * 1000003 + i * 2654435761) % 4503599627370496;
  const side = (g, s) => { const o = {}; g.pl[s].forEach(p => { o[MAP[p[0]]] = p[2]; }); return o; };
  const drafts = WORLDS_LIVE.games.map(g => E.inputs(T, g.blue, g.red, side(g, "blue"), side(g, "red")).x);
  const yieldNow = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const obj = e => { if(e.kind === "tower"){ const m = e.text.match(/^T([123]) (TOP|MID|BOT)$/); return m ? ["tower", m[2], +m[1]] : ["nxt", null, 4]; }
    if(e.kind === "inhib") return ["inhib", e.text.split(" ")[1], 4]; if(e.kind === "nexus") return ["nexus", null, 5];
    if(e.kind === "dragon" || e.kind === "elder") return ["dragon", null, null]; if(e.kind === "baron") return ["baron", null, null];
    if(e.kind === "herald") return ["herald", null, null]; if(e.kind === "grubs") return ["grub", null, null]; return null; };
  const cls = (a, b) => { const base = o => o[0] === "inhib" || o[0] === "nxt" || (o[0] === "tower" && o[2] === 3), outer = o => o[0] === "tower" && (o[2] === 1 || o[2] === 2),
      lanep = o => o[0] === "inhib" || (o[0] === "tower" && o[2] === 3);
    if(["tower", "inhib"].includes(a[0]) && ["tower", "inhib"].includes(b[0]) && a[1] && a[1] === b[1]){ const ra = a[0] === "tower" ? a[2] : 4, rb = b[0] === "tower" ? b[2] : 4; if(rb === ra + 1) return "same lane, next structure"; }
    if(lanep(a) && lanep(b) && a[1] && b[1] && a[1] !== b[1]) return "base, other lane";
    if(a[0] === "inhib" && b[0] === "nxt") return "inhibitor > nexus tower"; if(a[0] === "nxt" && b[0] === "nxt") return "nexus tower > nexus tower";
    if(a[0] === "nxt" && b[0] === "nexus") return "nexus tower > Nexus"; if(a[0] === "inhib" && b[0] === "nexus") return "inhibitor > Nexus";
    for(const [k, nm] of [["baron", "Baron"], ["dragon", "dragon"]]){ if(base(a) && b[0] === k) return `base > ${nm}`; if(a[0] === k && base(b)) return `${nm} > base`;
      if(outer(a) && b[0] === k) return `outer > ${nm}`; if(a[0] === k && outer(b)) return `${nm} > outer`; }
    return "other"; };
  const q = a => { a = a.slice().sort((x, y) => x - y); return QS.map(p => { const x = p * (a.length - 1), i = Math.floor(x); return Math.round((a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (x - i)) * 10) / 10; }); };
  const r3 = x => Math.round(x * 1000) / 1000;
  const runV = async (cal, tag) => { const S = new E.Sim(T.P, cal), G = {}; let games = 0;
    for(let gi = 0; gi < drafts.length; gi++){ for(let i = 0; i < SEEDS; i++){ const o = S.run(drafts[gi], seedOf(gi, i), true); games++;
        for(const sd of ["blue", "red"]){ const os = o.steps.filter(e => e.side === sd).map(e => [e.t, obj(e)]).filter(x => x[1]);
          for(let j = 1; j < os.length; j++){ const dt = os[j][0] - os[j - 1][0]; if(dt > CHAIN) continue; (G[cls(os[j - 1][1], os[j][1])] = G[cls(os[j - 1][1], os[j][1])] || []).push(dt); } } }
      window.__m64 = `${tag} ${gi + 1}/${drafts.length}`; await yieldNow(); }
    return Object.fromEntries(Object.entries(G).sort((a, b) => b[1].length - a[1].length).map(([k, x]) => [k, {pairs: x.length, "per game": r3(x.length / games), "s q10..q90": q(x),
      "share under 5 / 10 / 20 s": [5, 10, 20].map(c => r3(x.filter(v => v < c).length / x.length))}])); };
  const R = {source: "research/memory/m64_take_gaps_sim.js (3 Dec 2026 AEST)", drafts: drafts.length, seeds: SEEDS, note: "the sim's steps are whole seconds (floored); the real timelines are whole seconds too"};
  R["sim, v62"] = await runV(D, "v62"); R["sim, v61 (dragon_rift off)"] = await runV(Object.assign({}, D, {dragon_rift: "off"}), "v61");
  window.M64_RESULT = R; window.__m64 = "done"; return "done";
})();
