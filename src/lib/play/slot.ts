import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-real-time-lesson-scripts.md. The measured times and the 1.7 are from the written lesson.
export const wcet: PlayLesson = {
  slug: "deterministic-scheduling-wcet",
  title: "The slot that was always long enough",
  minutes: 7,
  thread: { name: "step", md: "it moves a wing flap, in 500 µs" },
  screens: [
    {
      kind: "context",
      where: "A computer in a plane. One small piece of code, the control step, moves a flap on the wing.",
      happening:
        "The step has a **slot** of 500 µs. For years that was enough. Then another job moves to the processor's second core, and now and then the step is **too long**. Nobody has changed the step. You'll follow it through the whole lesson.",
      words: [
        { term: "Slot", meaning: "a fixed piece of time that belongs to one job. (1000 µs are 1 ms.)" },
        { term: "Core", meaning: "one of several processors in the same chip." },
        { term: "Cache", meaning: "a small, fast memory in each core. What isn't there comes from the big, slow memory." },
      ],
      why: "\"How do you know the longest time your code can take?\" is a standard question for planes and cars.",
      watch: "what makes the same code slower.",
    },
    { kind: "scene", title: "A timetable", scene: "slot-table" },
    {
      kind: "steps",
      title: "The timetable in C",
      md: "That's nearly all of the scheduler:",
      code: "job table[4] = { step, sensors, step, log };\n\nfor (int i = 0; ; i = (i + 1) % 4) {\n    wait_for_timer();\n    table[i]();\n    if (time_used() > 500) overrun(i);\n}",
      steps: [
        { md: "The table, made at the desk. The step comes in every second slot.", line: 1 },
        { md: "Slot after slot, and after the last one the first again.", line: 3 },
        { md: "A timer starts each slot, always at the same moment.", line: 4 },
        { md: "The job of this slot runs to its end. **Nobody interrupts it.**", line: 5 },
        { md: "Too long? That's reported as an error. It must never happen.", line: 6 },
      ],
      end: "It all depends on one number: the longest time of each job.",
    },
    {
      kind: "scene",
      title: "How long does it take?",
      md: "You run the control step 200 times and measure. Then you do it again, and once more with an empty cache.",
      scene: "slot-runs",
    },
    {
      kind: "fix",
      title: "How long is the slot?",
      md: "The slowest run you've seen took 413 µs. How long do you make the slot?",
      choices: [
        {
          md: "413 µs, the slowest run",
          verdict: "The slowest so far",
          right: false,
          why: "You saw how much the slowest run changes from test to test. The next one may take 420.",
        },
        {
          md: "500 µs, about a fifth more",
          verdict: "With a margin",
          right: true,
          why: "A test only shows what you've **tested**, so you add a margin and give a reason for it. For the most critical code, a tool also calculates the longest way through the program.",
        },
        {
          md: "125 µs, the usual time with an empty cache",
          verdict: "Often too short",
          right: false,
          why: "Half of the runs would be too long. In a plane, one is too many.",
        },
      ],
    },
    { kind: "scene", title: "Same step, one more trap", scene: "slot-shared" },
    {
      kind: "fix",
      title: "What helps?",
      md: "The log job on core 2 slows down the control step on core 1. What do you do?",
      choices: [
        {
          md: "Tell core 2 that the log job is less urgent",
          verdict: "It has its own core",
          right: false,
          why: "Being less urgent only helps if two jobs share **one** core. These two run at the same time.",
        },
        {
          md: "Limit how much memory the log job may read per millisecond",
          verdict: "The step is in time",
          right: true,
          why: "Then the memory is free often enough. Afterwards you measure the step again, with the **worst neighbour** you can build on core 2.",
        },
        {
          md: "Measure again with core 2 switched off",
          verdict: "Proves nothing",
          right: false,
          why: "The test would pass, because the problem is switched off too. In the plane, core 2 is on.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you find the longest time your code can take, and what changes with several cores?",
      answer:
        "I measure on the real hardware, under the **worst conditions**: empty cache, the longest way through the code, and the chip with a lot to do. The slowest run is only the slowest I've seen, so I add a margin and give a reason for it.\n\nFor very critical code, a tool calculates an upper limit from the program itself.\n\nWith several cores, a time measured alone is **no longer valid**. The cores share the memory, so a neighbour can slow my code down.\n\nI find what they share, limit how much the others may use, and measure again with the worst neighbour running.",
      left: "how to choose the length of a slot, how the tools work, and what the aviation authorities ask for",
    },
  ],
};
