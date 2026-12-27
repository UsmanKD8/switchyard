/* SwitchYard - PART 1: SCHEDULING ENGINE
   Owner: Muhammad Usman Farooqi (25SP-011-AI)

   One simulator, sixteen policies. A policy says which ready process is best
   (score), whether it may interrupt the running one (preemptive) and how long
   a turn lasts (slice). Time moves one unit at a time.
   Ties: earlier arrival, then lower process number. Lower priority number wins. */
(function (root) {
  "use strict";
  const weight = (p) => Math.max(1, 10 - p.priority);
  const waited = (p, c) => c.t - p.arrival - (p.burst - c.left[p.pid]);
  const ratio = (p, c) => (waited(p, c) + p.burst) / p.burst;
  const aged = (p, c) => p.priority - Math.floor(waited(p, c) / 5);
  const mlq = (p) => (p.priority <= 1 ? 0 : p.priority <= 3 ? 1 : 2);
  const MLQ = ["System", "Interactive", "Batch"];
  const turn = (p, c) => c.q;

  const ALGORITHMS = {
    FCFS: { name: "First Come First Served", family: "Order and length", score: (p) => p.arrival, why: (p) => `it arrived first, at ${p.arrival}` },
    SJF: { name: "Shortest Job First", family: "Order and length", score: (p) => p.burst, why: (p) => `it has the shortest burst, ${p.burst}` },
    SRTF: { name: "Shortest Remaining Time First", family: "Order and length", preemptive: true, score: (p, c) => c.left[p.pid], why: (p, c) => `it has the least time left, ${c.left[p.pid]}` },
    LJF: { name: "Longest Job First", family: "Order and length", score: (p) => -p.burst, why: (p) => `it has the longest burst, ${p.burst}` },
    LRTF: { name: "Longest Remaining Time First", family: "Order and length", preemptive: true, score: (p, c) => -c.left[p.pid], why: (p, c) => `it has the most time left, ${c.left[p.pid]}` },
    HRRN: { name: "Highest Response Ratio Next", family: "Order and length", score: (p, c) => -ratio(p, c), why: (p, c) => `its response ratio is highest, ${ratio(p, c).toFixed(2)}` },
    PNP: { name: "Priority, non-preemptive", family: "Priority and deadline", uses: ["priority"], score: (p) => p.priority, why: (p) => `it has the best priority, ${p.priority}` },
    PP: { name: "Priority, preemptive", family: "Priority and deadline", uses: ["priority"], preemptive: true, score: (p) => p.priority, why: (p) => `it has the best priority, ${p.priority}` },
    AGING: { name: "Priority with aging", family: "Priority and deadline", uses: ["priority"], preemptive: true, score: aged, why: (p, c) => `its aged priority is best, ${aged(p, c)} (started at ${p.priority})` },
    EDF: { name: "Earliest Deadline First", family: "Priority and deadline", uses: ["deadline"], preemptive: true, score: (p) => p.deadline, why: (p) => `its deadline is nearest, ${p.deadline}` },
    RR: { name: "Round Robin", family: "Time sharing", uses: ["quantum"], fifo: true, score: () => 0, slice: turn, why: () => "it is at the front of the queue" },
    LOTTERY: { name: "Lottery", family: "Time sharing", uses: ["quantum", "priority"], slice: turn,
      pick(ready, c) {
        let n = Math.floor(c.random() * ready.reduce((s, p) => s + weight(p), 0));
        return ready.find((p) => (n -= weight(p)) < 0);
      }, why: (p) => `its ticket was drawn (it holds ${weight(p)})` },
    STRIDE: { name: "Stride", family: "Time sharing", uses: ["quantum", "priority"], slice: turn, score: (p, c) => c.pass[p.pid],
      ran(p, c) { c.pass[p.pid] += 2520 / weight(p); }, why: (p, c) => `its pass value is lowest, ${Math.round(c.pass[p.pid])}` },
    CFS: { name: "Completely Fair (simplified)", family: "Time sharing", uses: ["quantum", "priority"], score: (p, c) => c.pass[p.pid],
      slice: (p, c) => Math.max(1, Math.round((3 * c.q * weight(p)) / [p, ...c.ready].reduce((s, x) => s + weight(x), 0))),
      ran(p, c) { c.pass[p.pid] += 2520 / weight(p); }, why: (p, c) => `its virtual runtime is lowest, ${Math.round(c.pass[p.pid])}` },
    MLQ: { name: "Multilevel Queue", family: "Multiple queues", uses: ["quantum", "priority"], preemptive: true, fifo: true, score: mlq,
      slice: (p, c) => [c.q, c.q * 2, Infinity][mlq(p)], why: (p) => `it leads the highest busy queue, ${MLQ[mlq(p)]}` },
    MLFQ: { name: "Multilevel Feedback Queue", family: "Multiple queues", uses: ["quantum"], preemptive: true, fifo: true, score: (p, c) => c.level[p.pid],
      slice: (p, c) => [c.q, c.q * 2, Infinity][c.level[p.pid]], expired(p, c) { c.level[p.pid] = Math.min(2, c.level[p.pid] + 1); },
      why: (p, c) => `it leads the highest busy queue, level ${c.level[p.pid] + 1}` },
  };
  for (const [key, a] of Object.entries(ALGORITHMS)) Object.assign(a, { key, uses: a.uses || [], preemptive: !!a.preemptive });

  /** Seeded, so a lottery run can be repeated exactly. */
  function randomFrom(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  function run(key, processes, quantum = 2, seed = 7) {
    const a = ALGORITHMS[key];
    if (!a || !processes.length) throw new Error("Choose an algorithm and add at least one process.");
    const coming = processes.map((p) => ({ ...p, deadline: p.deadline ?? p.arrival + 3 * p.burst }))
      .sort((x, y) => x.arrival - y.arrival || x.pid - y.pid);
    const c = { t: 0, q: quantum, ready: [], left: {}, pass: {}, level: {}, random: randomFrom(seed) };
    const segments = [], steps = [], first = {}, finish = {};
    let cur = null, used = 0, limit = Infinity;

    const log = (type, pid, text) => steps.push({ t: c.t, type, pid, text });
    const compare = (x, y) => a.score(x, c) - a.score(y, c) || (a.fifo ? 0 : x.arrival - y.arrival || x.pid - y.pid);
    const pick = () => (a.pick ? a.pick(c.ready, c) : c.ready.reduce((best, p) => (compare(p, best) < 0 ? p : best)));
    const occupy = (pid, start, end) => {
      const last = segments[segments.length - 1];
      if (last && last.pid === pid) last.end = end; else segments.push({ pid, start, end });
    };

    while (Object.keys(finish).length < processes.length) {
      while (coming.length && coming[0].arrival <= c.t) {
        const p = coming.shift(), active = cur ? [cur, ...c.ready] : c.ready;
        c.left[p.pid] = p.burst; c.level[p.pid] = 0;
        c.pass[p.pid] = active.length ? Math.min(...active.map((x) => c.pass[x.pid])) : 0;
        c.ready.push(p);
        log("arrive", p.pid, `P${p.pid} arrives and joins the ready queue.`);
      }
      if (cur && used >= limit) {
        if (a.expired) a.expired(cur, c);
        if (c.ready.length) log("expire", cur.pid, `P${cur.pid} has used its turn of ${limit} and goes back to the queue.`);
        c.ready.push(cur); cur = null;
      }
      if (cur && a.preemptive && c.ready.length) {
        const rival = pick();
        if (compare(rival, cur) < 0) {
          log("preempt", cur.pid, `P${cur.pid} is interrupted by P${rival.pid}: ${a.why(rival, c)}.`);
          if (a.fifo) c.ready.unshift(cur); else c.ready.push(cur);
          cur = null;
        }
      }
      if (!cur) {
        if (!c.ready.length) {
          const next = coming[0].arrival;
          log("idle", null, `Nothing is ready, so the CPU is idle until ${next}.`);
          occupy(null, c.t, next); c.t = next;
          continue;
        }
        cur = pick();
        const why = c.ready.length === 1 ? "it is the only process ready" : a.why(cur, c);
        c.ready.splice(c.ready.indexOf(cur), 1);
        used = 0; limit = a.slice ? a.slice(cur, c) : Infinity;
        first[cur.pid] ??= c.t;
        const last = segments[segments.length - 1];
        if (!last || last.pid !== cur.pid) log("run", cur.pid, `P${cur.pid} gets the CPU: ${why}.`);
      }
      occupy(cur.pid, c.t, c.t + 1);
      c.left[cur.pid]--; used++; c.t++;
      if (a.ran) a.ran(cur, c);
      if (!c.left[cur.pid]) {
        finish[cur.pid] = c.t;
        log("done", cur.pid, `P${cur.pid} finishes.`);
        cur = null;
      }
    }
    return { key, segments, steps, first, finish, end: c.t };
  }

  const api = { ALGORITHMS, run };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== "undefined" ? window : globalThis);
