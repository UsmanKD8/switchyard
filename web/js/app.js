/* SwitchYard - PART 3: INTERFACE
   Owner: Ashar Arshad (25SP-015-AI)
   Every edit is simulated again at once; there is no separate "run" step. */
(function () {
  "use strict";
  const { ALGORITHMS, run } = window.Engine, { summarize, stateAt, compareAll } = window.Metrics, { TEAM, SAMPLES, GUIDE } = window.Content;
  const COLORS = ["#0b6b8f", "#b8480f", "#2f7a3a", "#7a3fa6", "#b3275c", "#7d5f00", "#1f5fbf", "#8a3b2a", "#00736b", "#5a5f13", "#a02c9a", "#44546a"];
  const MAX = 12, MAX_BURST = 60, MAX_TIME = 200, STORE = "switchyard.workspaces";
  const $ = (id) => document.getElementById(id);
  const color = (pid) => COLORS[(pid - 1) % COLORS.length];
  const tag = (pid) => `<span class="tag" style="--c:${color(pid)}">P${pid}</span>`;
  const list = Object.values(ALGORITHMS), families = [...new Set(list.map((a) => a.family))];

  let ws;                       // current workspace: { rows: [{arrival, burst, priority, deadline}], algorithm, quantum }
  let procs, quantum, result, summary;   // latest valid simulation
  let time = 0, timer = null;

  /* ---------- workspaces, saved in this browser ---------- */
  const toRows = (a) => a.map(([arrival, burst, priority]) => ({ arrival, burst, priority, deadline: null }));
  const store = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const save = (id = $("who").value) => { try { localStorage.setItem(STORE, JSON.stringify({ ...store(), current: id, [id]: ws })); } catch { /* storage blocked */ } };
  const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
  const FIELDS = { arrival: ["Arrival", 0, MAX_TIME], burst: ["Burst", 1, MAX_BURST], priority: ["Priority", 0, 99], deadline: ["Deadline", 1, 9999] };
  const okField = (k, v) => (k === "deadline" && v === null) || whole(v, FIELDS[k][1], FIELDS[k][2]);
  const okSaved = (w) => w && ALGORITHMS[w.algorithm] && whole(w.quantum, 1, 20) && Array.isArray(w.rows) && w.rows.length > 0 && w.rows.length <= MAX &&
    w.rows.every((r) => r && Object.keys(FIELDS).every((k) => okField(k, r[k])));

  function open(id) {
    const saved = store()[id], i = TEAM.findIndex((m) => m.id === id);
    ws = okSaved(saved) ? saved : { rows: toRows(Object.values(SAMPLES)[i]), algorithm: ["RR", "SRTF", "PP"][i], quantum: 2 };
    $("who").value = id;
    drawInputs(); update();
  }

  /* ---------- simulate and draw ---------- */
  function update() {
    stop();
    const a = ALGORITHMS[ws.algorithm];
    $("algo-name").textContent = a.name;
    $("algo-rule").textContent = GUIDE[a.key][0];
    $("algo-select").value = a.key;
    $("quantum-box").hidden = !a.uses.includes("quantum");
    document.querySelectorAll("#routes button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.key === a.key));
    const bad = check();
    $("problem").textContent = bad;
    if (bad) return;
    save();
    procs = ws.rows.map((r, i) => ({ pid: i + 1, ...r, deadline: r.deadline ?? r.arrival + 3 * r.burst }));
    quantum = ws.quantum;
    result = run(a.key, procs, quantum);
    summary = summarize(procs, result);
    const s = summary, figures = [["Average waiting", s.avgWT.toFixed(2)], ["Average turnaround", s.avgTAT.toFixed(2)], ["Average response", s.avgRT.toFixed(2)],
      ["CPU busy", Math.round(s.cpu) + "%"], ["Switches", s.switches]];
    if (a.uses.includes("deadline")) figures.push(["Missed deadlines", s.late]);
    $("figures").innerHTML = figures.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    drawLanes(); drawResults();
    $("scrub").max = result.end;
    seek(result.end);
    if (location.hash === "#compare") drawRanking();
  }

  function check() {
    let first = "";
    document.querySelectorAll("#procs tbody input").forEach((el) => {
      const i = +el.dataset.row, k = el.dataset.field, ok = okField(k, ws.rows[i][k]);
      el.classList.toggle("bad", !ok);
      if (!ok) first ||= `P${i + 1}: ${FIELDS[k][0].toLowerCase()} must be a whole number from ${FIELDS[k][1]} to ${FIELDS[k][2]}.`;
    });
    const okQ = whole(ws.quantum, 1, 20);
    $("quantum").classList.toggle("bad", !okQ);
    return first || (okQ ? "" : "Quantum must be a whole number from 1 to 20.");
  }

  const place = (start, end) => `left:${(100 * start) / result.end}%;width:${(100 * (end - start)) / result.end}%`;
  function drawLanes() {
    const end = result.end, label = (s) => (s.pid ? "P" + s.pid : "idle");
    let html = `<b>CPU</b><div class="lane main">` + result.segments.map((s) =>
      `<i class="${s.pid ? "" : "idle"}" style="${place(s.start, s.end)};--c:${color(s.pid)}" title="${label(s)}: ${s.start} to ${s.end}">${label(s)}</i>`).join("") + "</div>";
    for (const p of procs) {
      const mine = result.segments.filter((s) => s.pid === p.pid);
      let from = p.arrival, bars = "";
      for (const s of mine) {
        if (s.start > from) bars += `<i class="wait" style="${place(from, s.start)}" title="P${p.pid} waits: ${from} to ${s.start}"></i>`;
        bars += `<i style="${place(s.start, s.end)}" title="P${p.pid} runs: ${s.start} to ${s.end}"></i>`;
        from = s.end;
      }
      html += `<b style="color:${color(p.pid)}">P${p.pid}</b><div class="lane" style="--c:${color(p.pid)}">${bars}</div>`;
    }
    const step = [1, 2, 5, 10, 20, 50, 100].find((n) => end / n <= 26) || 200;
    let axis = "";
    for (let t = 0; t <= end; t += step) if (t === 0 || end - t >= step * 0.7 || t === end) axis += `<span style="left:${(100 * t) / end}%">${t}</span>`;
    if (end % step) axis += `<span style="left:100%">${end}</span>`;
    $("lanes").innerHTML = html + `<b></b><div class="axis" id="axis">${axis}</div><div class="rest" id="rest"></div>`;
    $("lanes").style.minWidth = Math.min(end * 24 + 52, 2400) + "px";
    $("lanes").style.marginRight = "12px";
  }

  function seek(t) {
    time = Math.max(0, Math.min(t, result.end));
    $("scrub").value = time;
    $("clock").textContent = `${time} / ${result.end}`;
    $("rest").style.width = `calc((100% - 52px) * ${1 - time / result.end})`;
    const states = stateAt(procs, result, time), cpu = states.find((s) => s.state === "Running"), ready = states.filter((s) => s.state === "Ready");
    $("on-cpu").innerHTML = cpu ? tag(cpu.pid) + `<div>${cpu.left} left</div>` : time === result.end ? "All finished" : "Idle";
    $("ready").innerHTML = ready.map((s) => tag(s.pid)).join("") || "Nobody";
    let steps = result.steps.filter((s) => s.t === time);
    if (!steps.length) steps = [{ text: cpu ? `P${cpu.pid} keeps the CPU.` : "Nothing is ready yet." }];
    $("why").innerHTML = steps.map((s) => `<li>${s.text}</li>`).join("");
    states.forEach((s) => { const el = $("state-" + s.pid); if (el) el.textContent = s.state; });
  }
  function stop() { clearInterval(timer); timer = null; $("play").textContent = "Play"; }
  function play() {
    if (timer) return stop();
    if (time >= result.end) seek(0);
    $("play").textContent = "Pause";
    timer = setInterval(() => { seek(time + 1); if (time >= result.end) stop(); }, Math.max(120, Math.min(600, 16000 / result.end)));
  }

  /* ---------- process table: inputs and results in the same row ---------- */
  function columns() { return ["arrival", "burst", ...["priority", "deadline"].filter((k) => ALGORITHMS[ws.algorithm].uses.includes(k))]; }
  function drawInputs() {
    $("quantum").value = ws.quantum ?? "";
    const cols = columns();
    $("procs").tHead.innerHTML = `<tr><th>Process</th>${cols.map((k) => `<th>${FIELDS[k][0]}</th>`).join("")}<th>Finish</th><th>Turnaround</th><th>Waiting</th><th>Response</th><th>State</th><th></th></tr>`;
    $("procs").tBodies[0].innerHTML = ws.rows.map((r, i) => `<tr><td>${tag(i + 1)}</td>${cols.map((k) =>
      `<td><input type="number" inputmode="numeric" data-row="${i}" data-field="${k}" aria-label="P${i + 1} ${FIELDS[k][0]}" min="${FIELDS[k][1]}" max="${FIELDS[k][2]}" value="${r[k] ?? ""}"></td>`).join("")}
      <td class="r"></td><td class="r"></td><td class="r"></td><td class="r"></td><td id="state-${i + 1}"></td>
      <td><button class="remove" data-remove="${i}" aria-label="Remove P${i + 1}" ${ws.rows.length === 1 ? "disabled" : ""}>Remove</button></td></tr>`).join("");
    $("add").disabled = ws.rows.length >= MAX;
  }
  function drawResults() {
    const cols = columns(), dl = cols.includes("deadline");
    summary.rows.forEach((r, i) => {
      const tr = $("procs").tBodies[0].rows[i], cells = tr.querySelectorAll(".r");
      [r.finish, r.tat, r.wt, r.rt].forEach((v, k) => (cells[k].textContent = v));
      cells[0].classList.toggle("late", dl && r.late);
      const input = tr.querySelector("[data-field=deadline]");
      if (input) input.placeholder = r.deadline;
    });
    const f = (x) => x.toFixed(2);
    $("procs").tFoot.innerHTML = `<tr><td colspan="${cols.length + 2}">Average</td><td>${f(summary.avgTAT)}</td><td>${f(summary.avgWT)}</td><td>${f(summary.avgRT)}</td><td colspan="2"></td></tr>`;
  }
  const setRows = (rows) => { ws.rows = rows; drawInputs(); update(); };
  const setAlgorithm = (key) => { ws.algorithm = key; drawInputs(); update(); };

  /* ---------- compare ---------- */
  function drawRanking() {
    const by = $("sort").value, all = compareAll(procs, quantum).sort((a, b) => a.s[by] - b.s[by] || a.s.avgWT - b.s.avgWT);
    const longest = Math.max(...all.map((x) => x.r.end)), least = all[0].s[by], f = (x) => x.toFixed(2);
    $("ranking").tBodies[0].innerHTML = all.map(({ key, r, s }) => `<tr data-key="${key}" class="${s[by] === least ? "best" : ""}"><td><button>${ALGORITHMS[key].name}</button></td>
      <td><div class="strip">${r.segments.filter((g) => g.pid).map((g) => `<i style="left:${(100 * g.start) / longest}%;width:${(100 * (g.end - g.start)) / longest}%;--c:${color(g.pid)}"></i>`).join("")}</div></td>
      <td>${f(s.avgWT)}</td><td>${f(s.avgTAT)}</td><td>${f(s.avgRT)}</td><td>${s.switches}</td><td>${s.late}</td></tr>`).join("");
  }

  /* ---------- pages ---------- */
  function show() {
    const id = ["board", "compare", "guide", "team"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "board";
    document.querySelectorAll(".page").forEach((p) => p.classList.toggle("on", p.id === "page-" + id));
    document.querySelectorAll("#nav a").forEach((a) => { const on = a.hash === "#" + id; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (id !== "board") stop();
    if (id === "compare") drawRanking();
    scrollTo(0, 0);
  }

  $("who").innerHTML = TEAM.map((m) => `<option value="${m.id}">${m.name}</option>`).join("");
  $("routes").innerHTML = families.map((f) => `<h2>${f}</h2>` + list.filter((a) => a.family === f).map((a) => `<button data-key="${a.key}">${a.name}</button>`).join("")).join("");
  $("algo-select").innerHTML = families.map((f) => `<optgroup label="${f}">${list.filter((a) => a.family === f).map((a) => `<option value="${a.key}">${a.name}</option>`).join("")}</optgroup>`).join("");
  $("sample").innerHTML += Object.keys(SAMPLES).map((s) => `<option>${s}</option>`).join("");
  $("guide-list").innerHTML = families.map((f) => `<div class="guide-group"><h2>${f}</h2>${list.filter((a) => a.family === f).map((a) => {
    const [rule, good, bad] = GUIDE[a.key];
    return `<article class="entry"><div><h3>${a.name}</h3><button data-key="${a.key}">Open on timeline</button></div><p><strong>Rule</strong>${rule}</p><p><strong>Good</strong>${good}</p><p><strong>Watch out</strong>${bad}</p></article>`;
  }).join("")}</div>`).join("");
  $("team-list").innerHTML = TEAM.map((m) => `<article class="panel"><h2>${m.name}</h2><div>${m.id}</div><ul>${m.did.map((d) => `<li>${d}</li>`).join("")}</ul><strong>${m.part}</strong><br><small>${m.files}</small></article>`).join("");

  $("who").onchange = (e) => open(e.target.value);
  $("algo-select").onchange = (e) => setAlgorithm(e.target.value);
  $("sort").onchange = drawRanking;
  for (const id of ["routes", "guide-list", "ranking"]) $(id).addEventListener("click", (e) => {
    const el = e.target.closest("[data-key]");
    if (el) { setAlgorithm(el.dataset.key); if (id !== "routes") location.hash = "board"; }
  });
  const read = (el) => (el.value.trim() === "" ? null : Number(el.value));
  $("quantum").oninput = (e) => { ws.quantum = read(e.target); update(); };
  $("procs").addEventListener("input", (e) => {
    const { row, field } = e.target.dataset;
    ws.rows[row][field] = e.target.validity.badInput ? NaN : read(e.target);
    update();
  });
  $("procs").addEventListener("click", (e) => { const i = e.target.dataset.remove; if (i !== undefined) setRows(ws.rows.filter((_, k) => k !== +i)); });
  $("add").onclick = () => setRows([...ws.rows, { arrival: Math.min(MAX_TIME, Math.max(0, ...ws.rows.map((r) => r.arrival || 0)) + 1), burst: 3, priority: 2, deadline: null }]);
  $("sample").onchange = (e) => { if (e.target.value) setRows(toRows(SAMPLES[e.target.value])); e.target.value = ""; };
  $("random").onclick = () => {
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    setRows(toRows(Array.from({ length: rnd(4, 7) }, (_, i) => [i ? rnd(0, 10) : 0, rnd(1, 9), rnd(0, 6)])));
  };
  $("play").onclick = play;
  $("back").onclick = () => { stop(); seek(time - 1); };
  $("forward").onclick = () => { stop(); seek(time + 1); };
  $("scrub").oninput = (e) => { stop(); seek(+e.target.value); };
  const drag = (e) => { const b = $("axis").getBoundingClientRect(); stop(); seek(Math.round((result.end * (e.clientX - b.left)) / b.width)); };
  $("lanes").onpointerdown = (e) => { if (e.button === 0) { $("lanes").setPointerCapture(e.pointerId); drag(e); } };
  $("lanes").onpointermove = (e) => { if ($("lanes").hasPointerCapture(e.pointerId)) drag(e); };
  addEventListener("hashchange", show);

  const last = store().current;
  open(TEAM.some((m) => m.id === last) ? last : TEAM[0].id);
  show();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
