import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-real-time-lesson-scripts.md. The measurement is from the written lesson, shortened.
export const preemptRt: PlayLesson = {
  slug: "preempt-rt-latency",
  title: "The arm that twitched",
  minutes: 7,
  thread: { name: "loop", md: "moves the arm, due every 1 ms" },
  screens: [
    {
      kind: "context",
      where: "A robot arm with a Linux computer inside. One program, the control loop, moves the arm.",
      happening:
        "The loop wakes up **every 1 ms** and moves the arm a little. That works well. But now and then the arm **twitches**. You'll follow this loop through the whole lesson.",
      words: [
        { term: "Kernel", meaning: "the core of Linux. It runs the hardware and decides which program runs." },
        { term: "Latency", meaning: "how late the loop really wakes up. 1000 µs are 1 ms." },
        { term: "Priority", meaning: "a number. The program with the highest one goes first." },
      ],
      why: "Robots, machines and cars run on Linux. \"Can Linux always be in time?\" is a common question.",
      watch: "the worst case, not the usual one.",
    },
    { kind: "scene", title: "Nearly always on time", scene: "arm-late" },
    {
      kind: "steps",
      title: "Read the measurement",
      md: "The tool `cyclictest` does what our loop does: it wakes every 1000 µs and writes down how late it was. This ran for 5 seconds on normal Linux, once on each core.",
      code: "cyclictest --priority=80 --interval=1000\n\nCore 0  Min: 10  Avg: 54  Max: 1097\nCore 1  Min: 16  Avg: 57  Max: 2083\nCore 2  Min: 17  Avg: 61  Max: 3445",
      steps: [
        { md: "*Avg* is the average: 54 µs late. That sounds good.", line: 3 },
        { md: "*Max* is the **slowest** wake-up. Here it's 2083 µs, so the loop missed two steps.", line: 4 },
        { md: "3445 µs. More than 50 times the average. That's when the arm **twitches**. Such slow ones are rare: the kernel must have a lot to do.", line: 5 },
      ],
      end: "The average tells you nothing. Only Max counts.",
    },
    {
      kind: "fix",
      title: "Is that enough?",
      md: "The arm can bear 500 µs. A colleague tries a different kernel, for 5 seconds on a quiet desk: **Max: 80**. What do you say?",
      choices: [
        {
          md: "Good: 80 is far below 500",
          verdict: "After 5 seconds",
          right: false,
          why: "The slow ones are rare. In 5 quiet seconds you may just not meet one.",
        },
        {
          md: "Run it for hours, with network and disk busy",
          verdict: "That's a test",
          right: true,
          why: "The kernel must have as much to do as in the real robot. Then the **Max** after some hours means something.",
        },
        {
          md: "Show me the average as well",
          verdict: "Doesn't matter",
          right: false,
          why: "One late step makes the arm twitch, however good the others were.",
        },
      ],
    },
    { kind: "scene", title: "What PREEMPT_RT changes", scene: "arm-rt" },
    {
      kind: "scene",
      title: "Who goes first?",
      md: "The loop waits for a new sensor value, and the **sensor's handler** fetches it. The network has a handler too. Both start at 50. Choose the priorities.",
      scene: "arm-order",
    },
    { kind: "scene", title: "Same arm, one more trap", scene: "arm-memory" },
    {
      kind: "fix",
      title: "Write it down",
      md: "You want to keep a record of every step on the disk. How does the loop do that?",
      choices: [
        {
          md: "It writes a line to the file in each step",
          verdict: "Waits for the disk",
          right: false,
          why: "Usually it's quick. But when the disk is busy, the loop has to wait, and the arm twitches.",
        },
        {
          md: "It gets new memory for each line and collects them",
          verdict: "Waits for memory",
          right: false,
          why: "Asking Linux for memory can take long too. Get everything **before** the loop starts.",
        },
        {
          md: "It puts the numbers into a list made beforehand. A second program part writes them to disk.",
          verdict: "The loop never waits",
          right: true,
          why: "The second part has a **low** priority and may wait for the disk as long as it likes.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you make Linux fit for a control loop that runs every 1 ms? Think of the kernel, priorities, memory and the test.",
      answer:
        "Real time means that the **worst case** is limited, not that it's fast. So I look at the maximum latency, measured for hours under full load.\n\nI use a kernel with **PREEMPT_RT**. There, nearly all kernel code can be interrupted, and interrupt handlers have a priority like programs.\n\nThe handler my loop waits for goes **above** the loop. Everything else goes below.\n\nThe loop itself must never wait: I lock its memory with `mlockall`, and it doesn't touch the disk or ask for memory.",
      left: "locks in drivers, keeping one core free for the loop, and the loop written in C",
    },
  ],
};
