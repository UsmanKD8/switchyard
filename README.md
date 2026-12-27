# SwitchYard

Sixteen CPU scheduling algorithms on one timeline. Edit the processes and see at once who runs, who waits and why.

**Live app:** https://switchyard-mauve.vercel.app

| Family | Algorithms |
|---|---|
| Order and length | FCFS, SJF, SRTF, LJF, LRTF, HRRN |
| Priority and deadline | Priority (non-preemptive), Priority (preemptive), Priority with aging, EDF |
| Time sharing | Round Robin, Lottery, Stride, Completely Fair (simplified) |
| Multiple queues | Multilevel Queue, Multilevel Feedback Queue |

## Team

| Member | Roll No | Part | Files |
|---|---|---|---|
| Muhammad Usman Farooqi | 25SP-011-AI | Scheduling engine | `web/js/engine.js`, `tests/test.js` |
| Rayyan Asif | 25SP-004-AI | Metrics and guide | `web/js/metrics.js`, `web/js/content.js` |
| Ashar Arshad | 25SP-015-AI | Interface | `web/index.html`, `web/style.css`, `web/js/app.js`, `web/sw.js` |

## Use

- **Timeline:** choose an algorithm, edit the process table, press Play or drag across the timeline.
- **Compare:** the same processes under all sixteen algorithms.
- **Workspace menu:** each member keeps separate processes, algorithm and quantum. Workspaces are saved in that browser only; there is no login and nothing syncs between devices.
- **Offline:** open the live app once, then install it from Chrome or Edge.

Run locally with `python -m http.server 8000 -d web`. Run the tests with `node tests/test.js`.

## Rules used

Turnaround = finish - arrival. Waiting = turnaround - burst. Response = first run - arrival.
A lower priority number is more important. Ties go to the earlier arrival, then the lower process number. Context switches take no time. A blank deadline means arrival + 3 x burst.
