import type { PlayLesson } from "./types";

// Screen order from docs/superpowers/specs/2026-12-29-week-2-lesson-scripts.md. Compiled with GCC 13.3 at -O2 for arm64 and x86-64.
// With a plain `ready`, a waiting loop checks it once and hangs, so B is never shown looping on one: it checks now and then.
export const memoryModel: PlayLesson = {
  slug: "memory-model-and-atomics",
  title: "The flag that arrived first",
  minutes: 5,
  thread: { name: "message", md: "`len = 0x1000`, then `ready = 1`" },
  screens: [
    {
      kind: "context",
      where: "A program on a computer with an **Arm** processor. Two parts of the program run at the same time and share memory.",
      happening:
        "Thread A has copied an **image** into memory. It tells thread B with a small **message**: first the size, `len = 0x1000`, then `ready = 1`. Now and then, B checks `ready`. Once it's 1, B reads `len` and shows the image. The old `len`, from the last image, is `0x0200`. You'll follow this one message through the whole lesson.",
      words: [
        { term: "Core", meaning: "a part of the processor that runs code. This one has several, all running at once." },
        { term: "Thread", meaning: "a part of a program that runs side by side with others. Thread A is on core 0, thread B on core 1." },
        { term: "Flag", meaning: "a variable that says “it's ready”. Ours is `ready`: 0 means wait, 1 means go." },
      ],
      why: "Drivers and firmware pass messages between cores all day. This bug can **pass every test** on one computer and show up on another.",
      watch: "which of A's two writes core 1 sees first.",
    },
    { kind: "scene", title: "The flag won the race", scene: "flag-race" },
    {
      kind: "scene",
      title: "Be the memory",
      md: "The film showed one possible order. Now you pick it. Tap a write to make it **visible** to core 1, and let B look when you like. Can you get B to use the old size? Once you have, tap **Release and acquire** and try again: `ready` now waits for `len`.",
      scene: "flag-order",
    },
    {
      kind: "steps",
      title: "What the pair promises",
      md: "That switch turned on two words in the code for our message. `ready` is now an `atomic_uint`: an **atomic**, a type made for sharing between threads.",
      code: "/* Thread A, on core 0 */\nlen = 0x1000;\natomic_store_explicit(&ready, 1,\n    memory_order_release);\n\n/* Thread B, on core 1 */\nif (atomic_load_explicit(&ready,\n    memory_order_acquire))\n    show(len);",
      steps: [
        { md: "A writes the size first, as before. This line didn't change.", line: 2, type: "A", hex: "1000" },
        {
          md: "A stores `ready` with **release**. It means: everything I wrote before this becomes visible first. That covers `len`, and the image too.",
          line: 4,
        },
        {
          md: "B loads `ready` with **acquire**. If it sees A's 1, then B also sees everything A wrote before the release.",
          line: 8,
        },
        {
          md: "Why does B need its own word? Suppose this line had no **acquire**. Then core 1 may read `len` early, before it has seen `ready`. B gets the old size, even if A did everything right.",
          line: 8,
          type: "B",
          hex: "0200",
          hot: 4,
        },
        { md: "With both words, a B that sees 1 always reads the new `len`.", line: 9, type: "B", hex: "1000" },
      ],
      end: "Release on the write, acquire on the read. It takes both.",
    },
    {
      kind: "fix",
      title: "Pick the fix",
      md: "Back to our first code, where `ready` was an ordinary variable. B must never act on `ready` with the old `len`. Which change **promises** that?",
      choices: [
        {
          md: "Write `len`, sleep for 1 ms, then set `ready`",
          verdict: "Works by luck",
          right: false,
          why: "B will nearly always get the new `len` now. But nothing **promises** the order. A sleep only gives the new `len` more time, and B may still read `len` early on its own side.",
        },
        {
          md: "Store `ready` with release, load it with acquire",
          verdict: "Always the new size",
          right: true,
          why: "Release keeps A's writes in order, and acquire keeps B's reads in order. If B sees 1, it gets `0x1000`.",
        },
        {
          md: "Set `ready` first, then write `len`",
          verdict: "Still the old size",
          right: false,
          why: "Now A says “ready” before it has written `len` at all. B can see 1 and read `0x0200` even when both writes arrive in order.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Same message, one more trap",
      md: "A colleague fixed our message another way: they made `ready` **volatile**. Below is what the compiler made for Arm, for their version and for yours. `[x0]` is where `len` is, `[x1]` is where `ready` is.",
      code: "volatile unsigned ready;\n\nvolatile, on Arm:\n  str   w3, [x0]  // len = 0x1000\n  str   w2, [x1]  // ready = 1\n\nrelease, on Arm:\n  str   w2, [x0]  // len = 0x1000\n  stlr  w0, [x1]  // ready = 1",
      steps: [
        {
          md: "**volatile** makes the compiler do every read and write of `ready`. So B really looks each time. It promises nothing about `len`.",
          line: 1,
        },
        { md: "`str` is Arm's plain store, and `w2` or `w3` holds the value it writes. This one writes `len`. The compiler kept it first here, though it didn't have to.", line: 4 },
        {
          md: "`ready` gets a plain `str` too. The core may make two plain stores visible in **either order**. So our bug is still there.",
          line: 5,
        },
        {
          md: "Yours has `stlr`, a **store-release**. The core can't make it visible before the `str` above it.",
          line: 9,
        },
        {
          md: "So why did their tests pass? They ran on a laptop with an **x86** processor. There, both versions are the same two plain `mov` instructions, and x86 keeps stores in order, and loads too.",
          line: 1,
        },
      ],
      end: "volatile only speaks to the compiler. The core never hears about it.",
    },
    {
      kind: "fix",
      title: "Pick the review comment",
      md: "The `volatile` version of our message is up for review. Its tests passed on the x86 laptop, and it ships on Arm. What do you write?",
      choices: [
        {
          md: "“Make `ready` atomic: release in A, acquire in B.”",
          verdict: "Fixed",
          right: true,
          why: "Release and acquire bind the compiler **and** the core. On x86 it's still the same two `mov` instructions, so the laptop loses nothing.",
        },
        {
          md: "“Looks good. B checks `ready` every time now.”",
          verdict: "Ships the bug",
          right: false,
          why: "B does check every time. But on Arm it can still see `ready` as 1 while `len` is `0x0200`.",
        },
        {
          md: "“Make `len` volatile too.”",
          verdict: "Still broken on Arm",
          right: false,
          why: "Now the **compiler** must keep the two writes in order. The core still gets two plain `str` instructions, and may show them in either order.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What's the difference between volatile and atomic?",
      answer:
        "**volatile** is for the compiler: do every read and write I wrote. I use it for hardware registers. It doesn't order other memory, the core can still reorder, and `x++` on a volatile can lose counts.\n\n**Atomic** is for sharing between threads. Each access happens in one piece, and it can carry an order. Say A writes `len`, then stores `ready` with **release**. If B loads `ready` with **acquire** and sees 1, it also sees the new `len`.\n\nOn Arm that's `stlr` and `ldar`. x86 keeps plain stores in order, so a missing release can pass every test on an x86 laptop. In the Linux kernel, the pair is `smp_store_release()` and `smp_load_acquire()`.",
      left: "a measurement of lost counts with `volatile`, the other memory orders, and where `volatile` is still right",
    },
  ],
};
