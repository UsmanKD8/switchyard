/* SwitchYard - PART 2: METRICS
   Owner: Rayyan Asif (25SP-004-AI)
   TAT = finish - arrival, WT = TAT - burst, RT = first run - arrival. */
(function (root) {
  "use strict";
  const Engine = typeof module !== "undefined" && module.exports ? require("./engine.js") : root.Engine;

  function summarize(procs, r) {
    const rows = procs.map((p) => {
      const finish = r.finish[p.pid], tat = finish - p.arrival;
      return { ...p, finish, tat, wt: tat - p.burst, rt: r.first[p.pid] - p.arrival, late: finish > (p.deadline ?? p.arrival + 3 * p.burst) };
    });
    const n = rows.length, sum = (k) => rows.reduce((s, x) => s + x[k], 0);
    return { rows, n, sumWT: sum("wt"), sumTAT: sum("tat"), avgWT: sum("wt") / n, avgTAT: sum("tat") / n, avgRT: sum("rt") / n,
      cpu: (100 * sum("burst")) / r.end, late: rows.filter((x) => x.late).length,
      switches: r.segments.filter((s, i) => i && s.pid && r.segments[i - 1].pid).length };
  }

  /** What every process is doing at time t. */
  function stateAt(procs, r, t) {
    const now = r.segments.find((s) => s.start <= t && t < s.end);
    return procs.map((p) => {
      const ran = r.segments.reduce((s, g) => (g.pid === p.pid ? s + Math.max(0, Math.min(g.end, t) - g.start) : s), 0);
      const state = ran === p.burst ? "Finished" : p.arrival > t ? "Not arrived" : now && now.pid === p.pid ? "Running" : "Ready";
      return { pid: p.pid, left: p.burst - ran, state };
    });
  }

  const compareAll = (procs, q) => Object.keys(Engine.ALGORITHMS).map((key) => {
    const r = Engine.run(key, procs, q);
    return { key, r, s: summarize(procs, r) };
  });

  const api = { summarize, stateAt, compareAll };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Metrics = api;
})(typeof window !== "undefined" ? window : globalThis);
