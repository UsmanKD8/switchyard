/* SwitchYard - PART 2: SAMPLE WORKLOADS AND GUIDE TEXT
   Owner: Rayyan Asif (25SP-004-AI) */
window.Content = {
  TEAM: [
    { id: "25SP-011-AI", name: "Muhammad Usman Farooqi", short: "Usman", algorithms: ["SJF", "SRTF"], part: "Part 1: Scheduling engine", files: "engine.js, tests/test.js",
      did: ["The simulator that all ten algorithms share", "The reason given for every scheduling decision", "Automatic tests against a second simulator"] },
    { id: "25SP-004-AI", name: "Rayyan Asif", short: "Rayyan", algorithms: ["FCFS", "HRRN"], part: "Part 2: Metrics and guide", files: "metrics.js, content.js",
      did: ["Waiting, turnaround and response times", "Process states at any moment", "Comparison of all algorithms, samples and guide text"] },
    { id: "25SP-015-AI", name: "Ashar Arshad", short: "Ashar", algorithms: ["LJF", "LRTF"], part: "Part 3: Interface", files: "index.html, style.css, app.js, sw.js",
      did: ["The timeline board and playback", "The process table, compare and guide pages", "Saved workspaces, phone layout and offline use"] },
  ],
  // [arrival, burst, priority]
  SAMPLES: {
    "Mixed": [[0, 5, 3], [1, 3, 1], [2, 8, 4], [3, 6, 2], [4, 4, 5]],
    "Long job first": [[0, 14, 3], [1, 2, 2], [2, 3, 1], [3, 1, 4], [4, 2, 2]],
    "Gaps in arrival": [[2, 3, 2], [4, 4, 1], [14, 2, 3], [15, 5, 1]],
    "All at once": [[0, 6, 2], [0, 8, 4], [0, 7, 1], [0, 3, 3]],
  },
  GUIDE: {
    FCFS: ["Run processes in the order they arrive, each to the end.", "Simple and nobody is skipped.", "One long job makes every short job behind it wait (the convoy effect)."],
    SJF: ["When the CPU is free, run the shortest job waiting.", "Low average waiting time.", "Burst times must be known, and long jobs can starve."],
    SRTF: ["Always run the job with the least time left, even if that interrupts another.", "The lowest possible average waiting time when burst times are known.", "Long jobs can starve, and there are more switches."],
    LJF: ["When the CPU is free, run the longest job waiting.", "Gets heavy jobs out of the way early.", "Short jobs wait a long time, so averages are poor."],
    LRTF: ["Always run the job with the most time left.", "Shows clearly what happens when long work is favoured.", "Everything finishes near the end, with many switches."],
    HRRN: ["Run the job with the highest (waiting + burst) / burst.", "Favours short jobs, but waiting raises the ratio, so nobody starves.", "The ratio must be recalculated at every decision, and it cannot interrupt a running job."],
    PNP: ["When the CPU is free, run the job with the lowest priority number.", "Important work goes first.", "An urgent arrival still waits for the running job, and low priority can starve."],
    PP: ["Always run the lowest priority number, interrupting if needed.", "Urgent work starts at once.", "Low-priority jobs can starve."],
    RR: ["Each job gets one time quantum, then goes to the back of the queue.", "Fair, and every job responds quickly.", "A small quantum causes many switches; a large one behaves like FCFS."],
    LOTTERY: ["Draw a ticket for every turn. A job holds 10 minus its priority, at least 1.", "Shares the CPU in proportion, and nobody starves.", "Random, so shares are only right on average. Here the draw is fixed so a run can be repeated."],
  },
};
