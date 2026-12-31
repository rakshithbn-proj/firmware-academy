import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-real-time-lesson-scripts.md. The 40 ms frame and the 15 ms limit are from the written lesson.
export const arinc653: PlayLesson = {
  slug: "arinc-653-partitioning",
  title: "The airspeed that was too old",
  minutes: 7,
  thread: { name: "speed", md: "one number, from flight control" },
  screens: [
    {
      kind: "context",
      where: "A plane. One computer runs three programs: flight control, navigation and maintenance.",
      happening:
        "Flight control measures the airspeed, and navigation needs it. After an update of flight control, navigation sometimes says: **this airspeed is too old**. Navigation itself hasn't changed. You'll follow the airspeed through the whole lesson.",
      words: [
        { term: "Partition", meaning: "one program with its own memory and its own time. A fault in it must not harm the others." },
        { term: "Window", meaning: "a piece of time that belongs to one partition." },
        { term: "Frame", meaning: "all windows in their order, here 40 ms. Then it starts again." },
      ],
      why: "ARINC 653 is the standard for this. It comes up in every avionics interview.",
      watch: "when the number is written, and when it's read.",
    },
    { kind: "scene", title: "Everyone has a window", scene: "speed-windows" },
    {
      kind: "scene",
      title: "Does it get enough?",
      md: "Flight control runs 50 times a second. So it needs 6 ms in **every 20 ms**, its period. Choose its windows in the 40 ms frame.",
      scene: "speed-enough",
    },
    {
      kind: "fix",
      title: "A fourth program",
      md: "A radio program is added. It needs 2 ms in **every 10 ms**. Which windows does it get in the 40 ms frame?",
      choices: [
        {
          md: "One of 8 ms",
          verdict: "Only once in 40 ms",
          right: false,
          why: "The sum is right, but for 30 ms the radio gets nothing.",
        },
        {
          md: "Two of 4 ms",
          verdict: "Two gaps",
          right: false,
          why: "Two of the four pieces of 10 ms stay empty.",
        },
        {
          md: "Four of 2 ms, one in each 10 ms",
          verdict: "Enough, every time",
          right: true,
          why: "What counts is that it gets its time in **every** period, not in the whole frame.",
        },
      ],
    },
    { kind: "scene", title: "The way of the airspeed", scene: "speed-age" },
    { kind: "scene", title: "Same airspeed, one more trap", scene: "speed-missed" },
    {
      kind: "fix",
      title: "What do you repair?",
      md: "Sometimes flight control doesn't get to write the airspeed before its window ends. What do you change?",
      choices: [
        {
          md: "In flight control: write the airspeed first, then do the new work",
          verdict: "Written every time",
          right: true,
          why: "If the time runs out, only the new work is cut short. Then measure how long flight control needs now, and give it a **longer window**.",
        },
        {
          md: "Give navigation a longer window",
          verdict: "It was in time",
          right: false,
          why: "Navigation read at the right moment. There was just no new number.",
        },
        {
          md: "Allow an age of 100 ms",
          verdict: "Hides the fault",
          right: false,
          why: "Then navigation calculates with an old speed and doesn't know. The limit follows from what **navigation** can bear, not from what's convenient.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What does ARINC 653 give you? Think of windows, periods and ports.",
      answer:
        "Several programs share one computer, and a fault in one can't harm the others. Each is a **partition** with its own memory and its own time.\n\nThe time is a fixed **frame** with windows. At the end of a window the system switches, whatever the program is doing. I give every partition enough time in each of its periods, and leave some time free.\n\nPartitions exchange data only through **ports**. A value comes with a mark that says whether it's still valid. How old it may be depends on what the reader needs.\n\nAll of this is fixed beforehand, in tables that are checked like code.",
      left: "ports that keep a queue, what happens after an error, and a program that checks a whole frame",
    },
  ],
};
