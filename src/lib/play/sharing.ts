import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md. The times are the written lesson's: two threads, 50 million adds
// each, on a 2.3 GHz Xeon.
export const cacheAware: PlayLesson = {
  slug: "cache-aware-programming",
  title: "Two counters, one line",
  minutes: 5,
  thread: { name: "counters", md: "`a` for thread A, `b` for thread B" },
  screens: [
    {
      kind: "context",
      where: "A program on a computer with several **cores**, processors that each run their own code. Each runs one **thread** of our program, and has its own **cache**: fast memory that holds copies.",
      happening:
        "Two threads finish jobs and count them. Thread A runs on core 0 and adds to `a`. Thread B runs on core 1 and adds to `b`. They never touch each other's counter. 50 million adds each should take 0.24 s, but they take **2.92 s**. You'll follow these two counters through the whole lesson.",
      words: [
        { term: "Cache line", meaning: "the block a cache copies at once. Here it's `0x40` bytes, so one line can hold several variables." },
        { term: "Only copy", meaning: "to **write**, a core needs the line for itself. Every other core must drop its copy first." },
      ],
      why: "More threads should be faster. This makes them **slower**, and nothing in the code looks wrong.",
      watch: "which core has the line.",
    },
    { kind: "scene", title: "The line that couldn't stay", scene: "sharing-bounce" },
    {
      kind: "scene",
      title: "Move the counter",
      md: "First `a` is at `0x1000` and `b` is right after it. Tap the two **adds** in turn, three times each. Then move `b` to `0x1040` and do it again.",
      scene: "sharing-place",
    },
    {
      kind: "fix",
      title: "Pick an address for b",
      md: "`a` stays at `0x1000`, at the start of a line. A line is `0x40` bytes. Someone suggests three other places for `b`. Which one keeps the two threads out of each other's way?",
      choices: [
        {
          md: "`0x1020`",
          verdict: "Same line",
          right: false,
          why: "The line with `a` goes from `0x1000` to `0x103F`. There's a gap between the counters now, but the line still moves on every add.",
        },
        {
          md: "`0x1038`",
          verdict: "Same line",
          right: false,
          why: "That's the last 8 bytes of the line with `a`. It's as far away as possible, and still in the same line.",
        },
        {
          md: "`0x1080`",
          verdict: "Its own line",
          right: true,
          why: "Lines start at `0x1000`, `0x1040`, `0x1080` and so on. `b` is in another line than `a`, so both cores can keep theirs.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Ask for a line each",
      md: "You don't choose addresses by hand. You tell the compiler. `atomic_ulong` is just the type of our counters, 8 bytes each. `&a` means the address of `a`.",
      code: "struct {\n    _Alignas(0x40) atomic_ulong a;\n    _Alignas(0x40) atomic_ulong b;\n} counts;",
      steps: [
        { md: "`_Alignas(0x40)` means: start at a multiple of `0x40`. That's where a line starts.", line: 2, type: "&a", hex: "00001000" },
        { md: "The same for `b`. The compiler can't put it right after `a`, so it leaves a gap and uses the next line.", line: 3, type: "&b", hex: "00001040" },
        { md: "The price is some empty memory after each counter. Do this only for data that different cores write all the time.", line: 3 },
        { md: "The same adds now take **0.24 s** instead of 2.92 s. That's 12 times faster, and no line of the threads' code has changed.", line: 4 },
      ],
      end: "Different variables aren't enough. They need different lines.",
    },
    { kind: "scene", title: "Same counters, one more trap", scene: "sharing-stop" },
    {
      kind: "fix",
      title: "A place for stop",
      md: "Both threads **read** `stop` before every add. Thread A writes `a`, and thread B writes `b`. Nobody writes `stop` until the very end. Where should it go?",
      choices: [
        {
          md: "In a line of its own",
          verdict: "Both keep a copy",
          right: true,
          why: "Nobody writes to that line, so nobody has to drop it. Each core reads `stop` from its own copy, every time.",
        },
        {
          md: "Next to `b` instead of `a`",
          verdict: "The other thread waits",
          right: false,
          why: "Now thread B's adds take the line away, and thread A has to fetch it again to read `stop`. The problem has only changed sides.",
        },
        {
          md: "Anywhere. It's only read, so it can't slow anything down",
          verdict: "It can",
          right: false,
          why: "You've just seen it. The flag isn't written, but its **neighbour** is. A write takes the whole line away from the other cores.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Two threads update different variables, and it's slower than one thread. Why?",
      answer:
        "Most likely **false sharing**: the variables are different, but they're in the same **cache line**. To write, a core needs the only copy of the line. So the line travels between the two cores on every write.\n\nThe fix is a line for each: `_Alignas(0x40)`, or counters for each core that are only added up at the end. In our test, that made the loop 12 times faster.\n\nData that is only read suffers too, if its neighbour is written. So I keep things that are read often away from things that are written often.\n\nTo find it, Linux has a tool, `perf c2c`. It lists the lines that cores take from each other.",
      left: "how much slower each level of memory is, structs of arrays, page lookups (the TLB), and working in blocks that fit the cache",
    },
  ],
};
