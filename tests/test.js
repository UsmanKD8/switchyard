// node tests/test.js - checks the engine against a separate brute-force simulator and general rules.
const assert = require("assert");
const { run, ALGORITHMS } = require("../web/js/engine.js");
const { summarize, stateAt } = require("../web/js/metrics.js");

function brute(key, procs, q, mode) {
  const left = {}, ct = {}, rank = (p) => (mode === "off" ? 0 : p.priority);
  let queue = [], cur = null, used = 0;
  procs.forEach((p) => (left[p.pid] = p.burst));
  const score = { FCFS: () => 0, SJF: (p) => p.burst, SRTF: (p) => left[p.pid], LJF: (p) => -p.burst, LRTF: (p) => -left[p.pid],
    HRRN: (p, t) => -(t - p.arrival - (p.burst - left[p.pid]) + p.burst) / p.burst, RR: () => 0 }[key];
  for (let t = 0; Object.keys(ct).length < procs.length; t++) {
    procs.filter((p) => p.arrival === t).forEach((p) => queue.push(p));
    if (key === "RR" && cur && used === q) { queue.push(cur); cur = null; }
    const order = [...queue].sort((x, y) => rank(x) - rank(y) || (key === "RR" ? 0 : score(x, t) - score(y, t) || x.arrival - y.arrival || x.pid - y.pid));
    const next = order[0];
    if (cur && next) {
      const urgent = mode === "pre" && rank(next) < rank(cur);
      const better = ["SRTF", "LRTF"].includes(key) && rank(next) === rank(cur) &&
        (score(next, t) - score(cur, t) || next.arrival - cur.arrival || next.pid - cur.pid) < 0;
      if (urgent || better) { queue.push(cur); cur = null; }
    }
    if (!cur && next) { cur = next; used = 0; queue = queue.filter((p) => p !== next); }
    if (!cur) continue;
    used++;
    if (!--left[cur.pid]) { ct[cur.pid] = t + 1; cur = null; }
  }
  return ct;
}
const make = (rows) => rows.map(([arrival, burst, priority = 0], i) => ({ pid: i + 1, arrival, burst, priority }));
const avg = (key, rows, mode) => { const p = make(rows), s = summarize(p, run(key, p, 2, mode)); return [s.avgWT, s.avgTAT]; };

const X = [[0, 5, 3], [1, 3, 1], [2, 8, 4], [3, 6, 2], [4, 4, 5]];
for (const [key, want] of Object.entries({ FCFS: [8.2, 13.4], SRTF: [6.4, 11.6], RR: [12.6, 17.8] })) assert.deepEqual(avg(key, X), want, key);
// FCFS with priority is the textbook priority scheduler.
assert.deepEqual(avg("FCFS", X, "non"), [7.8, 13]);
assert.deepEqual(avg("FCFS", X, "pre"), [8, 13.2]);

// Lottery shares the CPU by tickets: 9 against 1 while both jobs are waiting.
const lottery = run("LOTTERY", make([[0, 600, 1], [0, 600, 9]]), 1).segments
  .reduce((s, g) => s + (g.pid === 1 ? Math.max(0, Math.min(g.end, 600) - g.start) : 0), 0);
assert(Math.abs(lottery - 540) <= 30, "lottery share " + lottery);

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
let runs = 0;
for (let i = 0; i < 1000; i++) {
  const procs = make(Array.from({ length: rnd(1, 8) }, () => [rnd(0, 12), rnd(1, 9), rnd(0, 9)]));
  const q = rnd(1, 4);
  for (const key of Object.keys(ALGORITHMS)) for (const mode of ["off", "non", "pre"]) {
    const r = run(key, procs, q, mode), tag = `${key} q=${q} priority ${mode} ${JSON.stringify(procs)}`;
    r.segments.forEach((s, k) => assert.equal(s.start, k ? r.segments[k - 1].end : 0, tag));
    for (const p of procs) {
      const mine = r.segments.filter((s) => s.pid === p.pid);
      assert.equal(mine.reduce((s, g) => s + g.end - g.start, 0), p.burst, tag);
      assert(mine[0].start === r.first[p.pid] && mine[0].start >= p.arrival && mine.at(-1).end === r.finish[p.pid], tag);
      if (mode !== "pre" && !ALGORITHMS[key].preemptive && !ALGORITHMS[key].slice) assert.equal(mine.length, 1, tag);
    }
    r.segments.filter((s) => s.pid === null).forEach((s) => assert(procs.every((p) => r.finish[p.pid] <= s.start || p.arrival >= s.end), tag));
    if (key !== "LOTTERY") assert.deepEqual(r.finish, brute(key, procs, q, mode), tag);
    assert(stateAt(procs, r, r.end).every((s) => s.state === "Finished"), tag);
    runs++;
  }
}
console.log(`OK: ${runs} random runs across ${Object.keys(ALGORITHMS).length} algorithms, each with priority off, non-preemptive and preemptive`);
