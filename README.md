# SwitchYard

Eight CPU scheduling algorithms on one timeline. Enter your own processes and see at once who runs, who waits and why.

**Live app:** https://switchyard-mauve.vercel.app

| Member | Algorithms |
|---|---|
| Usman | SJF, SRTF, Round Robin |
| Rayyan | FCFS, HRRN |
| Ashar | LJF, LRTF, Lottery |

Priority is an option for every algorithm: off, non-preemptive or preemptive. Processes with equal priority follow the algorithm's own rule.

## Team

| Member | Roll No | Part | Files |
|---|---|---|---|
| Muhammad Usman Farooqi | 25SP-011-AI | Scheduling engine | `web/js/engine.js`, `tests/test.js` |
| Rayyan Asif | 25SP-004-AI | Metrics and guide | `web/js/metrics.js`, `web/js/content.js` |
| Ashar Arshad | 25SP-015-AI | Interface | `web/index.html`, `web/style.css`, `web/js/app.js`, `web/sw.js` |

## Use

- **Timeline:** choose an algorithm, enter your processes (name, arrival, burst) or load a sample, press Play, drag the playhead, or drag the clips themselves: a clip moves its arrival, its right edge changes its burst.
- **Compare:** the same processes under all eight algorithms.
- **Names at the top:** choose Usman, Rayyan or Ashar to open that member's algorithms. Each member keeps separate processes, algorithm and quantum. Workspaces are saved in that browser only; there is no login and nothing syncs between devices.
- **Offline:** open the live app once, then install it from Chrome or Edge.

Run locally with `python -m http.server 8000 -d web`. Run the tests with `node tests/test.js`.

## Rules used

Turnaround = finish - arrival. Waiting = turnaround - burst. Response = first run - arrival.
A lower priority number is more important. Ties go to the earlier arrival, then the lower process number. Context switches take no time.
