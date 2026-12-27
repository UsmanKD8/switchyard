// node tests/test.js - checks the engine against a separate brute-force simulator and general rules.
const assert = require("assert");
const { run, ALGORITHMS } = require("../web/js/engine.js");
const { summarize, stateAt } = require("../web/js/metrics.js");

function brute(key, procs, q) {
  const left = {}, ct = {}, queue = [];
  procs.forEach((p) => (left[p.pid] = p.burst));
  const now = { FCFS: () => 0, SJF: (p) => p.burst, SRTF: (p) => left[p.pid], LJF: (p) => -p.burst, LRTF: (p) => -left[p.pid],
    PNP: (p) => p.priority, PP: (p) => p.priority, EDF: (p) => p.deadline, HRRN: (p, t) => -(t - p.arrival + p.burst) / p.burst };
  let cur = null, used = 0;
  for (let t = 0; Object.keys(ct).length < procs.length; t++) {
    procs.filter((p) => p.arrival === t).forEach((p) => queue.push(p));
    if (key === "RR") {
      if (cur && used === q) { queue.push(cur); cur = null; }
      if (!cur && queue.length) { cur = queue.shift(); used = 0; }
    } else if (!cur || ["SRTF", "LRTF", "PP", "EDF"].includes(key))
      cur = queue.filter((p) => left[p.pid]).sort((a, b) => now[key](a, t) - now[key](b, t) || a.arrival - b.arrival || a.pid - b.pid)[0] || null;
    if (!cur) continue;
    used++;
    if (!--left[cur.pid]) { ct[cur.pid] = t + 1; cur = null; }
  }
  return ct;
}
const make = (rows) => rows.map(([arrival, burst, priority = 0, deadline = arrival + 3 * burst], i) => ({ pid: i + 1, arrival, burst, priority, deadline }));
const avg = (key, rows) => { const p = make(rows), s = summarize(p, run(key, p, 2)); return [s.avgWT, s.avgTAT]; };

const X = [[0, 5, 3], [1, 3, 1], [2, 8, 4], [3, 6, 2], [4, 4, 5]];
for (const [key, want] of Object.entries({ FCFS: [8.2, 13.4], SRTF: [6.4, 11.6], PP: [8, 13.2], RR: [12.6, 17.8] })) assert.deepEqual(avg(key, X), want, key);

// Aging: a low-priority job overtakes a stream of high-priority ones.
const stream = make([[0, 2, 3], ...Array.from({ length: 12 }, (_, i) => [i * 2, 2, 1])]);
assert(run("AGING", stream).finish[1] < run("PP", stream).finish[1]);
// MLFQ worked by hand with q = 1: turns of 1, then 2, then no limit.
assert.deepEqual(run("MLFQ", make([[0, 4], [0, 2]]), 1).segments.map((s) => [s.pid, s.start, s.end]),
  [[1, 0, 1], [2, 1, 2], [1, 2, 4], [2, 4, 5], [1, 5, 6]]);
// Fair-share policies split the CPU by weight: 1:1, then 9:1.
const share = (key, a, b) => run(key, make([[0, 60, a], [0, 60, b]]), 1).segments
  .reduce((s, g) => s + (g.pid === 1 ? Math.max(0, Math.min(g.end, 60) - g.start) : 0), 0);
for (const key of ["STRIDE", "CFS"]) {
  assert(Math.abs(share(key, 5, 5) - 30) <= 2, key);
  assert(Math.abs(share(key, 1, 9) - 54) <= 3, key);
}

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
let runs = 0;
for (let i = 0; i < 1500; i++) {
  const procs = make(Array.from({ length: rnd(1, 8) }, () => { const a = rnd(0, 12), b = rnd(1, 9); return [a, b, rnd(0, 9), a + b * rnd(1, 4)]; }));
  const q = rnd(1, 4);
  for (const key of Object.keys(ALGORITHMS)) {
    const r = run(key, procs, q), tag = `${key} q=${q}`;
    r.segments.forEach((s, k) => assert.equal(s.start, k ? r.segments[k - 1].end : 0, tag));
    for (const p of procs) {
      const mine = r.segments.filter((s) => s.pid === p.pid);
      assert.equal(mine.reduce((s, g) => s + g.end - g.start, 0), p.burst, tag);
      assert(mine[0].start === r.first[p.pid] && mine[0].start >= p.arrival && mine.at(-1).end === r.finish[p.pid], tag);
      if (!ALGORITHMS[key].preemptive && !ALGORITHMS[key].slice) assert.equal(mine.length, 1, tag);
    }
    r.segments.filter((s) => s.pid === null).forEach((s) => assert(procs.every((p) => r.finish[p.pid] <= s.start || p.arrival >= s.end), tag));
    if (["FCFS", "SJF", "SRTF", "LJF", "LRTF", "PNP", "PP", "EDF", "HRRN", "RR"].includes(key)) assert.deepEqual(r.finish, brute(key, procs, q), tag);
    assert(stateAt(procs, r, r.end).every((s) => s.state === "Finished"), tag);
    runs++;
  }
}
console.log(`OK: ${runs} random runs across ${Object.keys(ALGORITHMS).length} algorithms`);
