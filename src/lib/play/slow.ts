import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-4-lesson-scripts.md. The times and shares are the written lesson's measurements, rounded.
export const profiling: PlayLesson = {
  slug: "performance-profiling",
  title: "The slow part nobody suspected",
  minutes: 6,
  thread: { name: "report", md: "2,000 messages, in under 30 ms" },
  screens: [
    {
      kind: "context",
      where: "A program on a Linux computer. Drones send it messages, and it makes a report.",
      happening:
        "The report takes **113 ms**, and it must take less than 30. For each of the 2,000 messages, the program **cleans** the text and works out a **checksum**. Everybody in the team says: it's the checksum. Nobody has measured. You'll follow this one report through the whole lesson.",
      words: [
        { term: "clean", meaning: "our function that replaces strange characters with a question mark." },
        { term: "checksum", meaning: "our function that adds up a message in a special way, to find damaged ones." },
        { term: "strlen", meaning: "a small function from the C library. It counts how long a text is." },
      ],
      why: "\"This is slow. How do you find out why?\" comes up for drivers, GPUs and robots. The answer always starts with measuring.",
      watch: "how the numbers beat everybody's guess.",
    },
    { kind: "scene", title: "Look, again and again", scene: "slow-sample" },
    {
      kind: "scene",
      title: "What could you win?",
      md: "Say you made one function so fast that it took **no time at all**. How long would the report take? Tap each one.",
      scene: "slow-win",
    },
    {
      kind: "steps",
      title: "Why strlen is so busy",
      md: "It only counts a text. Who asks it to, so often? It's `clean`. Each text has `0x800` characters.",
      code: "/* before */\nfor (i = 0; i < strlen(s); i++)\n    if (strange(s[i])) s[i] = '?';\n\n/* after */\nn = strlen(s);\nfor (i = 0; i < n; i++)\n    if (strange(s[i])) s[i] = '?';",
      steps: [
        { md: "Before each round, the loop asks: is `i` still smaller than the length?", line: 2 },
        { md: "To answer, `strlen` walks through the **whole text**, up to its end. That's `0x800` characters, about 2,000.", line: 2, type: "once", hex: "800" },
        { md: "And the loop asks again for every character, so `0x800` times. 2,000 times 2,000: that's **four million** for one message.", line: 2, type: "all", hex: "400000" },
        { md: "The length never changes. So ask **once**, before the loop.", line: 6, type: "now", hex: "800" },
      ],
      end: "Measure again: 57 ms. Even a little better than 63, because clean's own loop got simpler too.",
    },
    {
      kind: "fix",
      title: "What next?",
      md: "57 ms, and it should be under 30. You make a new profile:\n\n```text\nchecksum   67 %\nmain       15 %\nclean      12 %\nothers      6 %\n```\n\nWhat do you work on?",
      choices: [
        {
          md: "`clean`, because that's where the bug was",
          verdict: "50 ms at best",
          right: false,
          why: "It's down to 12 %. Even if it took no time at all, you'd win 7 ms.",
        },
        {
          md: "`checksum`",
          verdict: "27 ms",
          right: true,
          why: "It's the widest now, and the only one that can get you under 30. It worked bit by bit, and now looks up a whole byte in a **table**. The team was right, but only in second place.",
        },
        {
          md: "`strlen`, because it was the widest",
          verdict: "That's the old profile",
          right: false,
          why: "It's hardly in the new one. After every change, the picture is a different one. That's why you measure again.",
        },
      ],
    },
    { kind: "scene", title: "Same report, one more trap", scene: "slow-wait" },
    {
      kind: "fix",
      title: "The missing 173 ms",
      md: "On the server, the report takes 200 ms, and 27 of them are work. What do you do?",
      choices: [
        {
          md: "Make `checksum` even faster",
          verdict: "27 ms at most",
          right: false,
          why: "If all the work took no time, the report would still take 173 ms.",
        },
        {
          md: "Find out what it waits for",
          verdict: "That's the big part",
          right: true,
          why: "Here it's the disk: it reads 2,000 messages one by one. Reading many at once cuts the waiting. The tool `perf stat` shows this early: 27 ms of work in 200 ms is a program that **waits**.",
        },
        {
          md: "Take ten times as many samples",
          verdict: "Same picture",
          right: false,
          why: "You'd get ten times as many samples of the work, and still none of the waiting.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "This program is slow. How do you find out why?",
      answer:
        "I measure before I change anything. First: is it **working or waiting**? `perf stat` compares the time it ran with the time on the clock.\n\nIf it's working, I take a **profile** with `perf record`: samples of which function is running. The widest one shows the most I can win. I fix that one thing, check that the result is still right, and measure again, because the picture changes.\n\nIf it's waiting, a faster function won't help. I find out what it waits for.\n\nI stop when it's fast enough, or when no function stands out any more.",
      left: "who called a function (call stacks and flame graphs), hardware counters, and how to measure on a chip without Linux",
    },
  ],
};
