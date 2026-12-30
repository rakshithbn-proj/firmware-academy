import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md. The times are invented; the three stopping points are the written lesson's.
export const gpuSubmission: PlayLesson = {
  slug: "gpu-command-submission",
  title: "The mouse that waited for the big job",
  minutes: 6,
  thread: { name: "screen", md: "one small job, due every 16 ms" },
  screens: [
    {
      kind: "context",
      where: "A PC with one GPU. It draws the screen, and it also runs an AI program in the background.",
      happening:
        "As soon as the AI program starts, the mouse pointer **jumps**. It moves only four times a second. Yet drawing the screen takes only 1 ms. You'll follow this one small screen job through the whole lesson.",
      words: [
        { term: "Job", meaning: "a list of commands for the GPU." },
        { term: "Queue", meaning: "a list in memory. The PC adds jobs at the end, and the GPU takes them from the front." },
        { term: "Scheduler", meaning: "software inside the GPU that decides which job runs next." },
      ],
      why: "\"Why does the screen stutter?\" is a favourite question for GPU firmware jobs.",
      watch: "when the GPU can change to another job.",
    },
    { kind: "scene", title: "One behind the other", scene: "mouse-line" },
    { kind: "scene", title: "A queue of its own", scene: "mouse-priority" },
    {
      kind: "scene",
      title: "Where may it stop?",
      md: "The screen is drawn every 16 ms, so it can't wait longer than that. Look at the three places where the GPU could stop the AI job.",
      scene: "mouse-stop",
    },
    {
      kind: "fix",
      title: "It still jumps, sometimes",
      md: "Your GPU can stop between pieces. That was fine, until a new AI program came. One of its pieces takes 100 ms. What helps?",
      choices: [
        {
          md: "Give the screen an even higher priority",
          verdict: "It's first already",
          right: false,
          why: "The screen is next in line. But the GPU can't stop **inside** a piece, so it waits up to 100 ms all the same.",
        },
        {
          md: "Split that piece into ten small ones",
          verdict: "10 ms at most",
          right: true,
          why: "Now there's a place to stop every 10 ms, and the screen is on time. The work stays the same.",
        },
        {
          md: "Make the queue longer",
          verdict: "Nothing changes",
          right: false,
          why: "The queue isn't full. The problem is the one job that's **running**.",
        },
      ],
    },
    { kind: "scene", title: "Same screen, one more trap", scene: "mouse-starve" },
    {
      kind: "fix",
      title: "Three programs",
      md: "Three AI programs run on this GPU, each with its own queue. All are equally important. Each has work for minutes. How does the scheduler share the GPU between them?",
      choices: [
        {
          md: "Let each one run until it has finished",
          verdict: "Minutes of waiting",
          right: false,
          why: "The last one gets nothing until both others are done. To its user, it looks dead.",
        },
        {
          md: "Always the one with the shortest job",
          verdict: "Somebody never runs",
          right: false,
          why: "If short jobs keep coming, the long one never gets a turn. That's what happened to the AI job just now.",
        },
        {
          md: "Each gets a short time in turn",
          verdict: "Fair",
          right: true,
          why: "These are **time slices**. After a few milliseconds the scheduler stops one and goes on with the next. All of them move forward.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How does a GPU share its time between several programs?",
      answer:
        "Each program has its own **queue** in memory. A **scheduler**, often firmware inside the GPU, decides which queue runs.\n\nIt looks at the **priority** first. The screen has to come before an AI job. Programs with the same priority get **time slices** in turn.\n\nBoth only work if the GPU can stop a running job. That's **preemption**. The finer it can stop, the shorter the wait, but the more it has to save. Between two pieces it's nearly nothing. In the middle of a piece it's many megabytes.\n\nAnd there has to be a limit, so that the most important queue can't take everything.",
      left: "the layers of a graphics driver, the queue and its doorbell in code, and what happens when a job hangs",
    },
  ],
};
