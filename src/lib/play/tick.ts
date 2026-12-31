import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md. The drift is computed in tick-model.ts; 1991 is the Patriot at Dhahran (GAO/IMTEC-92-26).
export const fixedFloat: PlayLesson = {
  slug: "fixed-and-floating-point",
  title: "The clock that lost three hours",
  minutes: 7,
  thread: { name: "clock", md: "goes on by 0.1 s, ten times a second" },
  screens: [
    {
      kind: "context",
      where: "A measuring device. Ten times a second, its program does this: `clock = clock + 0.1f;`",
      happening:
        "After **100 hours**, the clock shows only a little more than 96. More than **three hours** are missing. But no tick was lost, somebody counted them. You'll follow this clock, and at the end meet a real one with the same problem.",
      words: [
        { term: "Tick", meaning: "a small, regular signal. Here it comes every 0.1 seconds." },
        { term: "float", meaning: "the usual type for numbers with a decimal point, in 32 bits." },
      ],
      why: "\"Why isn't 0.1 + 0.2 equal to 0.3?\" is a classic. Mistakes like this one have cost lives.",
      watch: "what happens when the clock gets big.",
    },
    { kind: "scene", title: "0.1 doesn't fit", scene: "tick-fit" },
    { kind: "scene", title: "The steps get bigger", scene: "tick-steps" },
    {
      kind: "scene",
      title: "How wrong is the clock?",
      md: "Let the clock run. With each tick, the clock lands on the nearest step. Sometimes that's a bit too far, sometimes not far enough.",
      scene: "tick-wrong",
    },
    {
      kind: "fix",
      title: "How do you repair it?",
      md: "The clock must be right even after a year. What do you change?",
      choices: [
        {
          md: "Count the ticks in a whole number: `ticks++`",
          verdict: "Always exact",
          right: true,
          why: "Whole numbers aren't rounded, and a `uint32_t` has room for 13 years of ticks. This is **fixed point**: the number is whole, and everybody knows that 1 means 0.1 seconds. A float is still fine for values that **stay small**, such as a temperature.",
        },
        {
          md: "Add `0.1000001f` instead, that evens it out",
          verdict: "Right for one moment",
          right: false,
          why: "The mistake isn't always the same. It depends on how **big** the clock is. Sometimes it's too fast, sometimes too slow.",
        },
        {
          md: "Set the clock back to 0 every hour",
          verdict: "Then which hour is it?",
          right: false,
          why: "Within one hour the mistake is small. But somebody has to count the hours, and why not the ticks then?",
        },
      ],
    },
    { kind: "scene", title: "Another clock, one more trap", scene: "tick-radar" },
    {
      kind: "fix",
      title: "Which line is right?",
      md: "After 100 hours you measure something short, from tick `a = 3600000` to tick `b = 3600003`. That's 0.3 seconds. A float as big as `a * 0.1f` has steps of 0.03125. Which line gets it right?",
      choices: [
        {
          md: "`b * 0.1f - a * 0.1f`",
          verdict: "Two big, rounded numbers",
          right: false,
          why: "Both are around 360,000 seconds, so they're rounded to steps of 0.03125. You get **0.3125**, not 0.3.",
        },
        {
          md: "`(b - a) * 0.1f`",
          verdict: "Small and exact",
          right: true,
          why: "The subtraction works with whole numbers, so it's exact: 3. Only then comes 0.1, times a **small** number, so the mistake is tiny too.",
        },
        {
          md: "`(float)b * 0.1f - (float)a * 0.1f`",
          verdict: "The same as the first one",
          right: false,
          why: "`(float)` only turns the whole number into a float first. The rounding is still there.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "You need a clock that runs for months. Float or fixed point? And why?",
      answer:
        "**Fixed point**: I count whole ticks, and everybody knows that one tick is 0.1 seconds. Adding 1 is always exact.\n\nA **float** has only about 7 digits. The bigger the clock gets, the bigger its steps. After 100 hours they're 0.03 seconds, so adding 0.1 goes wrong each time. And 0.1 itself has no exact value in binary.\n\nFor the time between two moments I **subtract first**, in whole ticks, and turn it into seconds at the very end.\n\nFor values that stay small, such as a temperature, a float is fine.",
      left: "multiplying fixed-point numbers with 16 bits, the bits inside a float, and which one to take on which chip",
    },
  ],
};
