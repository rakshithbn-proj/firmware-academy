import type { PlayLesson } from "./types";

// Screen order from docs/superpowers/specs/2026-12-29-week-2-lesson-scripts.md. Code compiled with GCC 13.3 at -O2 for arm64;
// writel() and the barriers checked in Linux v6.17 (arch/arm64/include/asm/io.h, barrier.h, memory-barriers.txt).
export const barriers: PlayLesson = {
  slug: "coherence-and-barriers",
  title: "The doorbell that rang too early",
  minutes: 5,
  thread: { name: "job", md: "`len` was `0x0200`, now `0x1000`" },
  screens: [
    {
      kind: "context",
      where:
        "A Linux computer with an **Arm** processor and a graphics card, the **GPU**. The processor has several **cores**, and each one runs code. You're writing the driver, the part of Linux that gives the GPU work.",
      happening:
        "The GPU must copy our image, which is `0x1000` bytes. The driver writes that size into a **job** in memory and tells the GPU to look. But sometimes the GPU copies only `0x0200` bytes, the size from the last job. You'll follow this one job through the whole lesson.",
      words: [
        { term: "Job record", meaning: "a few fields in memory that say what to do. Ours has `len`, how many bytes to copy." },
        { term: "Doorbell", meaning: "a register in the GPU. The driver writes 1 to it to say: there's work, go and read the job." },
        { term: "Cache", meaning: "fast memory beside each core, holding copies. Ours is coherent: the hardware keeps the copies in agreement, and the GPU sees them too." },
      ],
      why: "Every driver hands work to hardware this way. Here the other reader is a **device**, not another core. Get the order wrong, and it does old work.",
      watch: "which of the two writes the GPU sees first.",
    },
    { kind: "scene", title: "The doorbell overtook the job", scene: "doorbell-early" },
    {
      kind: "scene",
      title: "Don't the caches agree?",
      md: "The GPU read an old `len`. Shouldn't the caches prevent that? Below is the **cache line** that holds our job, the small block that caches copy, as two cores see it. Tap these four in order and look for an old value: Core 0 reads, Core 1 reads, Core 0 writes, Core 1 reads.",
      scene: "doorbell-copies",
    },
    {
      kind: "steps",
      title: "Put a barrier between",
      md: "The caches agree, but our new `len` hadn't reached a cache when the doorbell rang. The two writes must **stay in order**. A **barrier** does that: what's above it must be seen before what's below it. Lines 1 and 2 are the C. Below them is what the Arm core runs, shortened.",
      code: "job->len = 0x1000;\nwritel(1, doorbell);\n\nstr  w2, [x0]   /* len */\ndmb  oshst\nstr  w0, [x1]   /* doorbell */",
      steps: [
        {
          md: "`str` is a write. The new `len` may still be waiting inside the core. If the GPU looked now, it could read the old one.",
          line: 4,
          type: "GPU",
          hex: "00000200",
          hot: 8,
        },
        {
          md: "`writel()` is how the kernel writes a register. On Arm it's two things: a **barrier**, then the write. An x86 processor keeps this order by itself, so there it's just the write.",
          line: 2,
        },
        {
          md: "`dmb` is the barrier. In `oshst`, `st` means writes only, and `osh` means the order holds for **devices** too, not just for cores.",
          line: 5,
        },
        {
          md: "Then the doorbell. The GPU can't see this write before the new `len`. So when it reads our job, it gets the right size.",
          line: 6,
          type: "GPU",
          hex: "00001000",
        },
      ],
      end: "The barrier doesn't make a write arrive sooner. It only keeps the order.",
    },
    {
      kind: "fix",
      title: "Pick the fix",
      md: "Our driver rang the doorbell with no barrier at all. In a review, colleagues say where they'd put one. Which order makes the GPU read our new `len`?",
      choices: [
        {
          md: "Write `len`, ring the doorbell, then the **barrier**",
          verdict: "Still too early",
          right: false,
          why: "A barrier keeps apart what's above it and what's below it. Both writes are above this one, so the doorbell can still overtake `len`.",
        },
        {
          md: "Write `len`, then the **barrier**, then ring the doorbell",
          verdict: "In order",
          right: true,
          why: "That's what `writel()` does for you. There's also a `writel_relaxed()`, which leaves the barrier out. Use that one here, and our bug is back.",
        },
        {
          md: "Ring the doorbell, then the **barrier**, then write `len`",
          verdict: "Too late",
          right: false,
          why: "Now the order is certain, and it's the wrong one. The GPU is told to look before `len` is written.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Same job, one more trap",
      md: "The GPU gets the right `len` now. When it's done, it answers in our job: `copied` is how many bytes it copied, and `status` 1 means done. The driver set `status` to 0 before the doorbell. `copied` still holds `0x0200` from the last job.",
      code: "/* the GPU, when it's done */\ncopied = 0x1000;\nstatus = 1;\n\n/* the driver */\nif (job->status == 1)\n    got = job->copied;",
      steps: [
        {
          md: "The driver checks `status` first and reads `copied` second. The GPU writes them the other way round. That **looks safe**.",
          line: 6,
        },
        {
          md: "But an Arm core may start a read early. While it waits for `status`, it guesses that the `if` will be true and loads `copied`. That's still the old value.",
          line: 7,
          type: "got",
          hex: "00000200",
          hot: 8,
        },
        {
          md: "Now the GPU finishes. It writes the new `copied` first, then `status`. It did everything right.",
          line: 2,
          type: "GPU",
          hex: "00001000",
        },
        {
          md: "Then `status` reaches the core, and it's 1. The guess about the `if` was right, so the core **keeps** its `copied`. But it loaded that one too soon.",
          line: 7,
          type: "got",
          hex: "00000200",
          hot: 8,
        },
      ],
      end: "The GPU wrote in order. The driver read out of order.",
    },
    {
      kind: "steps",
      title: "A barrier for reads",
      md: "The driver used a `copied` that it had read too soon. For our writes, a barrier kept the order. For reads there's one too: **`dma_rmb()`**.",
      code: "if (job->status == 1) {\n    dma_rmb();\n    got = job->copied;\n}",
      steps: [
        { md: "The GPU has finished. The driver reads `status`, and it's 1.", line: 1 },
        {
          md: "`dma_rmb()` is the **read barrier**. Reads below it count only if they happen after the reads above it. A `copied` from before is no good any more.",
          line: 2,
        },
        { md: "So the core reads `copied` **now**. The GPU wrote it before `status`, so it must be the new one.", line: 3, type: "got", hex: "00001000" },
      ],
      end: "Going out: job, barrier, doorbell. Coming back: status, barrier, result.",
    },
    {
      kind: "fix",
      title: "Read it in order",
      md: "Another driver has the same bug: it reads `status`, then `copied`, with nothing between them. What do you tell its author?",
      choices: [
        {
          md: "Nothing to add: the `if` already orders them",
          verdict: "Still old, sometimes",
          right: false,
          why: "On Arm, an `if` doesn't put two **reads** in order. The core may load `copied` before it knows the answer to the `if`.",
        },
        {
          md: "Put `dma_rmb();` before both reads",
          verdict: "Still old, sometimes",
          right: false,
          why: "Both reads are below the barrier then, and it doesn't order them with each other. `copied` can still be loaded first.",
        },
        {
          md: "Put `dma_rmb();` between the two reads",
          verdict: "In order",
          right: true,
          why: "`copied` is now read after `status`. So when `status` is 1, the driver gets `0x1000`.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "A driver works on x86, but on Arm the GPU sometimes runs an old job. Why?",
      answer:
        "I'd suspect **ordering**. The driver writes the job to memory, then rings a doorbell register. x86 keeps those two writes in order. Arm may let the doorbell overtake the job, so the GPU reads what was there before.\n\nCoherent caches don't prevent it. They agree about one address and promise nothing about the order of two.\n\nI'd look for `writel_relaxed()` on the doorbell and use **`writel()`**, which has the barrier inside. Then I'd check the way back: after `status` says done, the driver needs **`dma_rmb()`** before it reads the result.",
      left: "how caches find each other's copies, the DMB, DSB and ISB barriers, and a full descriptor ring",
    },
  ],
};
