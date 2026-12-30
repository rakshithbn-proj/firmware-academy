import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md. The times are the written lesson's (2.3 GHz Xeon). GCC 13.3 for
// x86-64 turns the `if` into a conditional move (cmovs) at -O2.
export const microarchitecture: PlayLesson = {
  slug: "cpu-microarchitecture",
  title: "The sort that made it faster",
  minutes: 5,
  thread: { name: "loop", md: "`if (p >= 0x80) sum += p;`" },
  screens: [
    {
      kind: "context",
      where:
        "A computer that checks camera images. One small loop goes through an image, pixel by pixel, and adds up the bright ones. A pixel `p` is one byte, and **bright** means `0x80` or more.",
      happening:
        "The image has 16 million pixels, and the loop takes 66 ms. Then a colleague sorts the pixels first, darkest to brightest. The same loop, with the same pixels, now takes **13 ms**. You'll follow this one loop through the whole lesson.",
      words: [
        { term: "Pipeline", meaning: "the processor works like an assembly line. It starts the next instruction before the last one is finished." },
        { term: "Branch", meaning: "a place where the code can go two ways, such as our `if`." },
      ],
      why: "Two versions of the same loop can differ five times in speed. Interviewers ask **why**, and \"sorted is faster\" isn't an answer.",
      watch: "what the processor does before it knows the answer to the `if`.",
    },
    { kind: "scene", title: "Guess, and keep going", scene: "bright-pipeline" },
    {
      kind: "scene",
      title: "Watch it guess",
      md: "Here are eight pixels from our image. This processor's rule is simple: guess **the same as last time**. Tap **Next pixel** until all eight are done. Then sort them and do it again.",
      scene: "bright-guess",
    },
    {
      kind: "fix",
      title: "Brightest first",
      md: "Mixed pixels took 66 ms, and sorted ones 13 ms. Now someone sorts the image **the other way round**: all the bright pixels come first, then all the dark ones. How long does the loop take?",
      choices: [
        {
          md: "About 66 ms. Now it starts with all the work",
          verdict: "No",
          right: false,
          why: "The adds were never the slow part. Both orders add the same bright pixels. The time went into wrong guesses.",
        },
        {
          md: "About 13 ms, like the first sort",
          verdict: "Right",
          right: true,
          why: "A guess goes wrong where the answer **changes**. Here it changes once, from bright to dark. The direction doesn't matter.",
        },
        {
          md: "About 40 ms, halfway between",
          verdict: "No",
          right: false,
          why: "Half the pixels are bright, but that doesn't make half the guesses wrong. Count how often the answer changes from one pixel to the next: once.",
        },
      ],
    },
    {
      kind: "steps",
      title: "No if, no guess",
      md: "Sorting 16 million pixels takes time too. Here's another way: write the loop **without** an `if`. It makes a **mask**, a number that lets a pixel through or blocks it.",
      code: "u64 mask = -(u64)(p >= 0x80);\nsum += p & mask;",
      steps: [
        { md: "The first pixel is `0xC4`. It's bright, so `p >= 0x80` is true.", line: 1, type: "p", hex: "C4" },
        { md: "In C, true is the number 1. `(u64)` makes it a 64-bit number.", line: 1, type: "true", hex: "0000000000000001" },
        { md: "Then the minus. A `u64` can't be negative, so -1 becomes the largest number there is: **all ones**, every bit set.", line: 1, type: "mask", hex: "FFFFFFFFFFFFFFFF" },
        { md: "`&` keeps the bits that are set on both sides. With all ones, that's the whole pixel. So `0xC4` is added.", line: 2, type: "adds", hex: "C4" },
        { md: "The next pixel is `0x12`, a dark one. False is 0, and minus 0 is still 0.", line: 1, type: "mask", hex: "0000000000000000" },
        { md: "`0x12 & 0` is 0, so nothing is added. That's what the `if` did for a dark pixel.", line: 2, type: "adds", hex: "00" },
        { md: "Bright or dark, the same two lines run. The processor always knows what comes next. This loop takes about **14 ms**, mixed or sorted.", line: 2 },
      ],
      end: "There's nothing to decide, so there's nothing to guess.",
    },
    {
      kind: "steps",
      title: "Same loop, one more trap",
      md: "You put the mask into the real program, and it isn't any faster. Why not? The 66 ms came from a **test build**, made to keep the `if`. The real program is built with `-O2`, which tells the compiler to make fast code.",
      code: "/* you wrote */\nif (p >= 0x80) sum += p;\n\n/* -O2 runs this, shown as C */\nx = sum + p;\nsum = (p >= 0x80) ? x : sum;",
      steps: [
        { md: "This is the loop you wrote. In the test build it stays an `if`, so the processor has to guess: 66 ms for mixed pixels.", line: 2 },
        {
          md: "With `-O2`, the compiler changes it. First it always works out the new sum, for every pixel. Say `sum` is `0x100`, and the pixel is the dark `0x12`.",
          line: 5,
          type: "x",
          hex: "0112",
        },
        {
          md: "Then it keeps the new sum or the old one. `0x12` is dark, so the old one stays. That's a single instruction, a **conditional move**. The code never goes two ways, so there's nothing to guess.",
          line: 6,
          type: "sum",
          hex: "0100",
        },
        { md: "So the branch was already gone. With `-O2`, both your loop and the mask take 9 to 15 ms.", line: 6 },
        {
          md: "How could you have known? **Count.** On Linux, `perf stat -e branch-misses` runs a program and counts its wrong guesses. The test build makes about 8 million, one for every second pixel. Without the `if`, almost none are left.",
          line: 6,
        },
      ],
      end: "Count the wrong guesses first. Then you know if they're the problem.",
    },
    {
      kind: "fix",
      title: "Pick the next step",
      md: "The real program, built with `-O2`, is still too slow for the camera. You count, and there are **almost no wrong guesses**. What do you do next?",
      choices: [
        {
          md: "Sort the pixels first",
          verdict: "Slower",
          right: false,
          why: "Sorting only saves wrong guesses, and there are none left to save. The sort itself takes time, so the program gets slower.",
        },
        {
          md: "Look for the lost time somewhere else",
          verdict: "Right",
          right: true,
          why: "Guessing isn't what slows this build down. Both tricks you know would fix a problem it doesn't have. The next lessons follow another usual suspect: waiting for memory.",
        },
        {
          md: "Write the loop with the mask",
          verdict: "No change",
          right: false,
          why: "The mask removes the `if`. In this build, the compiler has already done that.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Why does sorting an array make this loop faster?",
      answer:
        "Because of **branch prediction**: the processor guesses which way the `if` goes. It works on several instructions at once, so it can't wait for the answer.\n\nWith mixed data it often guesses wrong. Then it throws away the work it started, about 15 cycles each time on the machine we measured. Sorted, the answer changes only once, so nearly every guess is right.\n\nI could also remove the branch, with a mask or a conditional move. Compilers often do that themselves at `-O2`. So before I change the code, I'd count the wrong guesses with `perf stat` and look at the assembly.",
      left: "what else stops a pipeline, processors that run instructions out of order, and Spectre, an attack that uses wrong guesses",
    },
  ],
};
