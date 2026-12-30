/* SwitchYard - PART 1: SCHEDULING ENGINE
   Owner: Muhammad Usman Farooqi (25SP-011-AI)

   One simulator, eight policies. A policy says which ready process is best
   (score), whether it may interrupt the running one (preemptive) and how long
   a turn lasts (slice). Time moves one unit at a time.
   Priority is an option for every policy, not a policy of its own:
     off  processes are chosen by the policy alone
     non  better priority goes first, but never interrupts the running process
     pre  better priority goes first and may interrupt
   Equal priorities are settled by the policy. Ties: earlier arrival, then lower process number. Lower priority number wins. */
(function (root) {
  "use strict";
  const name = (p) => p.name || "P" + p.pid;
  const weight = (p) => Math.max(1, 10 - p.priority);
  const waited = (p, c) => c.t - p.arrival - (p.burst - c.left[p.pid]);
  const ratio = (p, c) => (waited(p, c) + p.burst) / p.burst;

  const ALGORITHMS = {
    FCFS: { name: "First Come First Served", score: (p) => p.arrival, why: (p) => `it arrived first, at ${p.arrival}` },
    SJF: { name: "Shortest Job First", score: (p) => p.burst, why: (p) => `it has the shortest burst, ${p.burst}` },
    SRTF: { name: "Shortest Remaining Time First", preemptive: true, score: (p, c) => c.left[p.pid], why: (p, c) => `it has the least time left, ${c.left[p.pid]}` },
    LJF: { name: "Longest Job First", score: (p) => -p.burst, why: (p) => `it has the longest burst, ${p.burst}` },
    LRTF: { name: "Longest Remaining Time First", preemptive: true, score: (p, c) => -c.left[p.pid], why: (p, c) => `it has the most time left, ${c.left[p.pid]}` },
    HRRN: { name: "Highest Response Ratio Next", score: (p, c) => -ratio(p, c), why: (p, c) => `its response ratio is highest, ${ratio(p, c).toFixed(2)}` },
    RR: { name: "Round Robin", uses: ["quantum"], fifo: true, score: () => 0, slice: (p, c) => c.q, why: () => "it is at the front of the queue" },
    LOTTERY: { name: "Lottery", uses: ["quantum", "priority"], slice: (p, c) => c.q,
      pick(ready, c) {
        let n = Math.floor(c.random() * ready.reduce((s, p) => s + weight(p), 0));
        return ready.find((p) => (n -= weight(p)) < 0);
      }, why: (p) => `its ticket was drawn (it holds ${weight(p)})` },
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

  function run(key, processes, quantum = 2, priority = "off", seed = 7) {
    const a = ALGORITHMS[key];
    if (!a || !processes.length) throw new Error("Choose an algorithm and add at least one process.");
    const coming = [...processes].sort((x, y) => x.arrival - y.arrival || x.pid - y.pid);
    const c = { t: 0, q: quantum, ready: [], left: {}, random: randomFrom(seed) };
    const segments = [], steps = [], first = {}, finish = {};
    let cur = null, used = 0, limit = Infinity;

    const log = (type, pid, text) => steps.push({ t: c.t, type, pid, text });
    const rank = (p) => (priority === "off" ? 0 : p.priority);
    const compare = (x, y) => rank(x) - rank(y) || a.score(x, c) - a.score(y, c) || (a.fifo ? 0 : x.arrival - y.arrival || x.pid - y.pid);
    const best = () => { const top = Math.min(...c.ready.map(rank)); return c.ready.filter((p) => rank(p) === top); };
    const pick = () => (a.pick ? a.pick(best(), c) : c.ready.reduce((b, p) => (compare(p, b) < 0 ? p : b)));
    const reason = (p, others) => {
      if (!others.length) return "it is the only process ready";
      if (others.every((x) => rank(x) > rank(p))) return `it has the best priority, ${p.priority}`;
      const equal = others.some((x) => rank(x) !== rank(p)) ? `among those with priority ${p.priority}, ` : "";
      return equal + a.why(p, c);
    };
    const occupy = (pid, start, end) => {
      const last = segments[segments.length - 1];
      if (last && last.pid === pid) last.end = end; else segments.push({ pid, start, end });
    };

    while (Object.keys(finish).length < processes.length) {
      while (coming.length && coming[0].arrival <= c.t) {
        const p = coming.shift();
        c.left[p.pid] = p.burst;
        c.ready.push(p);
        log("arrive", p.pid, `${name(p)} arrives and joins the ready queue.`);
      }
      if (cur && used >= limit) {
        if (c.ready.length) log("expire", cur.pid, `${name(cur)} has used its turn of ${limit} and goes back to the queue.`);
        c.ready.push(cur); cur = null;
      }
      if (cur && c.ready.length && (a.preemptive || priority === "pre")) {
        const rival = pick();
        const allowed = rank(rival) === rank(cur) ? a.preemptive : priority === "pre";
        if (allowed && compare(rival, cur) < 0) {
          log("preempt", cur.pid, `${name(cur)} is interrupted by ${name(rival)}: ${reason(rival, [cur, ...c.ready.filter((p) => p !== rival)])}.`);
          c.ready.push(cur);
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
        const why = reason(cur, c.ready.filter((p) => p !== cur));
        c.ready.splice(c.ready.indexOf(cur), 1);
        used = 0; limit = a.slice ? a.slice(cur, c) : Infinity;
        first[cur.pid] ??= c.t;
        const last = segments[segments.length - 1];
        if (!last || last.pid !== cur.pid) log("run", cur.pid, `${name(cur)} gets the CPU: ${why}.`);
      }
      occupy(cur.pid, c.t, c.t + 1);
      c.left[cur.pid]--; used++; c.t++;
      if (!c.left[cur.pid]) {
        finish[cur.pid] = c.t;
        log("done", cur.pid, `${name(cur)} finishes.`);
        cur = null;
      }
    }
    return { key, segments, steps, first, finish, end: c.t };
  }

  const api = { ALGORITHMS, run };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== "undefined" ? window : globalThis);
