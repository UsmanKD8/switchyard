/* SwitchYard - PART 3: INTERFACE
   Owner: Ashar Arshad (25SP-015-AI)
   Every edit is simulated again at once; there is no separate "run" step. */
(function () {
  "use strict";
  const { ALGORITHMS, run } = window.Engine, { summarize, stateAt, compareAll } = window.Metrics, { TEAM, SAMPLES, GUIDE } = window.Content;
  const COLORS = ["#0b6b8f", "#b8480f", "#2f7a3a", "#7a3fa6", "#b3275c", "#7d5f00", "#1f5fbf", "#8a3b2a", "#00736b", "#5a5f13", "#a02c9a", "#44546a"];
  const MAX = 12, MAX_BURST = 60, MAX_TIME = 200, LABEL = 118, STORE = "switchyard.workspaces";
  const $ = (id) => document.getElementById(id);
  const color = (pid) => COLORS[(pid - 1) % COLORS.length];
  const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const nameOf = (pid) => esc(procs[pid - 1].name);
  const tag = (pid) => `<span class="tag" style="--c:${color(pid)}">${nameOf(pid)}</span>`;
  const ownerOf = (key) => TEAM.find((m) => m.algorithms.includes(key));
  const PRIORITY = { off: "Off", non: "On, non-preemptive", pre: "On, preemptive" };

  let me;                       // the member whose name is selected
  let ws;                       // current workspace: { rows: [{name, arrival, burst, priority}], algorithm, quantum, priority }
  let procs, quantum, priority, result, summary;   // latest valid simulation
  let time = 0, timer = null;

  /* ---------- workspaces, saved in this browser ---------- */
  const blank = () => ({ name: "", arrival: null, burst: null, priority: null });
  // Example data that earlier versions filled in (arrival-burst). It had no names, and is dropped; anything a user typed is kept.
  const OLD_EXAMPLES = ["0-5 1-3 2-8 3-6 4-4", "0-14 1-2 2-3 3-1 4-2", "2-3 4-4 14-2 15-5", "0-6 0-8 0-7 0-3"];
  const isExample = (rows) => rows.every((r) => !r.name) && OLD_EXAMPLES.includes(rows.map((r) => `${r.arrival}-${r.burst}`).join(" "));
  const store = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const save = (id = me.id) => { try { localStorage.setItem(STORE, JSON.stringify({ ...store(), current: id, [id]: ws })); } catch { /* storage blocked */ } };
  const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
  const FIELDS = { arrival: ["Arrival", 0, MAX_TIME], burst: ["Burst", 1, MAX_BURST], priority: ["Priority", 0, 99] };
  const okField = (k, v) => whole(v, FIELDS[k][1], FIELDS[k][2]);
  const okSaved = (w) => w && whole(w.quantum, 1, 20) && Array.isArray(w.rows) && w.rows.length > 0 && w.rows.length <= MAX &&
    w.rows.every((r) => r && Object.keys(FIELDS).every((k) => r[k] === null || okField(k, r[k]))) && !isExample(w.rows);

  /** Choosing a name (own = true) always lands on one of that member's algorithms. */
  function open(id, own) {
    const saved = store()[id], i = TEAM.findIndex((m) => m.id === id);
    me = TEAM[i];
    const start = me.algorithms[0];
    // An algorithm saved by an older version may no longer exist: keep the processes, change only that.
    const before = { PNP: "non", PP: "pre" };   // priority used to be two separate algorithms
    ws = okSaved(saved) ? { ...saved, rows: saved.rows.map((r) => ({ ...r, name: String(r.name ?? "").slice(0, 16) })), algorithm: ALGORITHMS[saved.algorithm] ? saved.algorithm : start,
      priority: PRIORITY[saved.priority] ? saved.priority : before[saved.algorithm] || "off" } : { rows: [blank()], algorithm: start, quantum: 2, priority: "off" };
    if (own && !me.algorithms.includes(ws.algorithm)) ws.algorithm = start;
    document.body.dataset.member = me.short.toLowerCase();
    document.querySelectorAll("#who button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === id));
    drawGuide();
    result = null;
    drawInputs(); update();
  }

  /* ---------- simulate and draw ---------- */
  function update() {
    stop();
    const a = ALGORITHMS[ws.algorithm];
    $("algo-name").textContent = a.name;
    $("algo-rule").textContent = GUIDE[a.key][0];
    drawRoutes();
    const owner = ownerOf(a.key);
    $("owner").textContent = `${owner.name}, ${owner.id}`;
    document.querySelectorAll(".priority").forEach((el) => (el.value = ws.priority));
    $("quantum-box").hidden = !a.uses.includes("quantum");
    const { bad, missing } = check();
    $("problem").textContent = bad || missing;
    $("problem").classList.toggle("error", !!bad);
    if (!bad) save();
    if (missing || bad) { showResult(); return; }
    procs = ws.rows.map((r, i) => ({ pid: i + 1, ...r, name: r.name.trim() || "P" + (i + 1), priority: r.priority ?? 0 }));
    quantum = ws.quantum; priority = ws.priority;
    result = run(a.key, procs, quantum, priority);
    summary = summarize(procs, result);
    const s = summary, figures = [["Average waiting", s.avgWT.toFixed(2)], ["Average turnaround", s.avgTAT.toFixed(2)], ["Average response", s.avgRT.toFixed(2)],
      ["CPU busy", Math.round(s.cpu) + "%"], ["Switches", s.switches]];
    $("figures").innerHTML = figures.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    showResult(); drawLanes(); drawResults();
    $("scrub").max = result.end;
    seek(result.end);
    if (location.hash === "#compare") drawRanking();
  }

  /** The timeline and playback appear once there is something to show. */
  function showResult() { document.querySelectorAll(".result, #ranking").forEach((el) => (el.hidden = !result)); $("no-data").hidden = !!result; }

  function check() {
    let first = "", missing = "";
    document.querySelectorAll("#procs tbody [data-field]:not([data-field=name])").forEach((el) => {
      const i = +el.dataset.row, k = el.dataset.field, v = ws.rows[i][k], ok = v === null || okField(k, v);
      if (v === null) missing = "Fill in every box, or load a sample, to see the timeline. A process name is optional.";
      el.classList.toggle("bad", !ok);
      if (!ok) first ||= `P${i + 1}: ${FIELDS[k][0].toLowerCase()} must be a whole number from ${FIELDS[k][1]} to ${FIELDS[k][2]}.`;
    });
    const okQ = whole(ws.quantum, 1, 20);
    $("quantum").classList.toggle("bad", !okQ);
    return { bad: first || (okQ ? "" : "Quantum must be a whole number from 1 to 20."), missing };
  }

  const place = (start, end) => `left:${(100 * start) / result.end}%;width:${(100 * (end - start)) / result.end}%`;
  function drawLanes() {
    const end = result.end, label = (s) => (s.pid ? nameOf(s.pid) : "idle");
    let html = `<b>CPU</b><div class="lane main">` + result.segments.map((s) =>
      `<i class="${s.pid ? "" : "idle"}" style="${place(s.start, s.end)};--c:${color(s.pid)}" title="${label(s)}: ${s.start} to ${s.end}">${label(s)}</i>`).join("") + "</div>";
    for (const p of procs) {
      const mine = result.segments.filter((s) => s.pid === p.pid);
      let from = p.arrival, bars = "";
      for (const s of mine) {
        if (s.start > from) bars += `<i class="wait" style="${place(from, s.start)}" title="${nameOf(p.pid)} waits: ${from} to ${s.start}"></i>`;
        bars += `<i style="${place(s.start, s.end)}" title="${nameOf(p.pid)} runs: ${s.start} to ${s.end}"></i>`;
        from = s.end;
      }
      html += `<b style="color:${color(p.pid)}" title="${nameOf(p.pid)}">${nameOf(p.pid)}</b><div class="lane" style="--c:${color(p.pid)}">${bars}</div>`;
    }
    const step = [1, 2, 5, 10, 20, 50, 100].find((n) => end / n <= 26) || 200;
    let axis = "";
    for (let t = 0; t <= end; t += step) if (t === 0 || end - t >= step * 0.7 || t === end) axis += `<span style="left:${(100 * t) / end}%">${t}</span>`;
    if (end % step) axis += `<span style="left:100%">${end}</span>`;
    $("lanes").innerHTML = html + `<b></b><div class="axis" id="axis">${axis}</div><div class="rest" id="rest"></div>`;
    $("lanes").style.minWidth = Math.min(end * 24 + LABEL, 2400) + "px";
    $("lanes").style.marginRight = "12px";
  }

  function seek(t) {
    time = Math.max(0, Math.min(t, result.end));
    $("scrub").value = time;
    $("clock").textContent = `${time} / ${result.end}`;
    $("rest").style.width = `calc((100% - ${LABEL}px) * ${1 - time / result.end})`;
    const states = stateAt(procs, result, time), cpu = states.find((s) => s.state === "Running"), ready = states.filter((s) => s.state === "Ready");
    $("on-cpu").innerHTML = cpu ? tag(cpu.pid) + `<div>${cpu.left} left</div>` : time === result.end ? "All finished" : "Idle";
    $("ready").innerHTML = ready.map((s) => tag(s.pid)).join("") || "Nobody";
    let steps = result.steps.filter((s) => s.t === time);
    if (!steps.length) steps = [{ text: cpu ? `${procs[cpu.pid - 1].name} keeps the CPU.` : "Nothing is ready yet." }];
    $("why").innerHTML = steps.map((s) => `<li>${esc(s.text)}</li>`).join("");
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
  function columns() { return ["arrival", "burst", ...(ws.priority !== "off" || ALGORITHMS[ws.algorithm].uses.includes("priority") ? ["priority"] : [])]; }
  function drawInputs() {
    $("quantum").value = ws.quantum ?? "";
    const cols = columns();
    $("procs").tHead.innerHTML = `<tr><th>Process</th>${cols.map((k) => `<th>${FIELDS[k][0]}</th>`).join("")}<th>Finish</th><th>Turnaround</th><th>Waiting</th><th>Response</th><th>State</th><th></th></tr>`;
    $("procs").tBodies[0].innerHTML = ws.rows.map((r, i) => `<tr><td><span class="swatch" style="--c:${color(i + 1)}"></span><input type="text" maxlength="16" data-row="${i}" data-field="name" aria-label="Name of process ${i + 1}" placeholder="P${i + 1}" value="${esc(r.name)}"></td>${cols.map((k) =>
      `<td><input type="number" inputmode="numeric" data-row="${i}" data-field="${k}" aria-label="P${i + 1} ${FIELDS[k][0]}" min="${FIELDS[k][1]}" max="${FIELDS[k][2]}" value="${r[k] ?? ""}"></td>`).join("")}
      <td class="r"></td><td class="r"></td><td class="r"></td><td class="r"></td><td id="state-${i + 1}"></td>
      <td><button class="remove" data-remove="${i}" aria-label="Remove P${i + 1}">Remove</button></td></tr>`).join("");
    $("add").disabled = ws.rows.length >= MAX;
  }
  function drawResults() {
    const cols = columns();
    summary.rows.forEach((r, i) => {
      const tr = $("procs").tBodies[0].rows[i], cells = tr.querySelectorAll(".r");
      [r.finish, r.tat, r.wt, r.rt].forEach((v, k) => (cells[k].textContent = v));
    });
    const f = (x) => x.toFixed(2);
    $("procs").tFoot.innerHTML = `<tr><td colspan="${cols.length + 2}">Average</td><td>${f(summary.avgTAT)}</td><td>${f(summary.avgWT)}</td><td>${f(summary.avgRT)}</td><td colspan="2"></td></tr>`;
  }
  const setRows = (rows) => { ws.rows = rows; drawInputs(); update(); };
  const setAlgorithm = (key) => { ws.algorithm = key; drawInputs(); update(); };

  /* ---------- algorithms by member ---------- */
  function drawRoutes() {
    const other = ownerOf(ws.algorithm);   // another member's algorithm is listed only while it is open
    const button = (k, by) => `<button data-key="${k}" aria-pressed="${k === ws.algorithm}">${ALGORITHMS[k].name}${by}</button>`;
    $("routes").innerHTML = me.algorithms.map((k) => button(k, "")).join("") + (other === me ? "" : button(ws.algorithm, ` (${other.short})`));
  }
  function drawGuide() {
    $("guide-list").innerHTML = [me, ...TEAM.filter((m) => m !== me)].map((g) => `<div class="guide-group"><h2>${g.name}</h2>${g.algorithms.map((k) => {
      const [rule, good, bad] = GUIDE[k];
      return `<article class="entry"><div><h3>${ALGORITHMS[k].name}</h3><button data-key="${k}">Open on timeline</button></div><p><strong>Rule</strong>${rule}</p><p><strong>Good</strong>${good}</p><p><strong>Watch out</strong>${bad}</p></article>`;
    }).join("")}</div>`).join("");
  }

  /* ---------- compare ---------- */
  function drawRanking() {
    if (!result) return;
    const by = $("sort").value, all = compareAll(procs, quantum, priority).sort((a, b) => a.s[by] - b.s[by] || a.s.avgWT - b.s.avgWT);
    const longest = Math.max(...all.map((x) => x.r.end)), least = all[0].s[by], f = (x) => x.toFixed(2);
    $("ranking").tBodies[0].innerHTML = all.map(({ key, r, s }) => `<tr data-key="${key}" class="${s[by] === least ? "best" : ""}"><td><button>${ALGORITHMS[key].name}</button></td><td class="by">${me.algorithms.includes(key) ? `<b>${me.short}</b>` : ownerOf(key).short}</td>
      <td><div class="strip">${r.segments.filter((g) => g.pid).map((g) => `<i style="left:${(100 * g.start) / longest}%;width:${(100 * (g.end - g.start)) / longest}%;--c:${color(g.pid)}"></i>`).join("")}</div></td>
      <td>${f(s.avgWT)}</td><td>${f(s.avgTAT)}</td><td>${f(s.avgRT)}</td><td>${s.switches}</td></tr>`).join("");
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

  $("who").innerHTML = TEAM.map((m) => `<button data-id="${m.id}">${m.short}</button>`).join("");
  $("team-list").innerHTML = TEAM.map((m) => `<article class="panel"><h2>${m.name}</h2><div>${m.id}</div><p class="own">${m.algorithms.map((k) => `<button data-key="${k}" data-member="${m.id}">${ALGORITHMS[k].name}</button>`).join("")}</p><ul>${m.did.map((d) => `<li>${d}</li>`).join("")}</ul><strong>${m.part}</strong><br><small>${m.files}</small></article>`).join("");

  $("who").onclick = (e) => { if (e.target.dataset.id) { open(e.target.dataset.id, true); if (location.hash === "#team") location.hash = "board"; } };
  $("team-list").onclick = (e) => {
    const { key, member } = e.target.dataset;
    if (key) { open(member); setAlgorithm(key); location.hash = "board"; }
  };
  document.querySelectorAll(".priority").forEach((el) => {
    el.innerHTML = Object.entries(PRIORITY).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
    el.onchange = () => { ws.priority = el.value; drawInputs(); update(); };
  });
  $("sort").onchange = drawRanking;
  for (const id of ["routes", "guide-list", "ranking"]) $(id).addEventListener("click", (e) => {
    const el = e.target.closest("[data-key]");
    if (el) { setAlgorithm(el.dataset.key); if (id !== "routes") location.hash = "board"; }
  });
  const read = (el) => (el.value.trim() === "" ? null : Number(el.value));
  $("quantum").oninput = (e) => { ws.quantum = read(e.target); update(); };
  $("procs").addEventListener("input", (e) => {
    const { row, field } = e.target.dataset;
    ws.rows[row][field] = field === "name" ? e.target.value : e.target.validity.badInput ? NaN : read(e.target);
    update();
  });
  $("procs").addEventListener("click", (e) => { const i = e.target.dataset.remove; if (i !== undefined) { const left = ws.rows.filter((_, k) => k !== +i); if (!left.length) result = null; setRows(left.length ? left : [blank()]); } });
  const addRow = () => {
    if (ws.rows.length >= MAX) return;
    setRows([...ws.rows, blank()]);
    $("procs").querySelector(`[data-row="${ws.rows.length - 1}"]`).focus();
  };
  $("add").onclick = addRow;
  $("procs").addEventListener("keydown", (e) => { if (e.key === "Enter" && +e.target.dataset.row === ws.rows.length - 1) addRow(); });
  $("sample").innerHTML += Object.keys(SAMPLES).map((s) => `<option>${s}</option>`).join("");
  $("sample").onchange = (e) => {
    const rows = SAMPLES[e.target.value].map(([name, arrival, burst, priority]) => ({ name, arrival, burst, priority }));
    e.target.value = "";
    const typed = ws.rows.some((r) => r.name || r.arrival !== null || r.burst !== null);
    const isSample = Object.values(SAMPLES).some((s) => JSON.stringify(s) === JSON.stringify(ws.rows.map((r) => [r.name, r.arrival, r.burst, r.priority])));
    if (typed && !isSample && !confirm("Replace the processes you entered with this sample?")) return;
    setRows(rows);
  };
  $("clear").onclick = () => { result = null; setRows([blank()]); };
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
