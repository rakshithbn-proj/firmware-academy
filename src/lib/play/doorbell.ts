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
      why: "Every driver hands work to hardware this way. Two cores can trip over the same thing, as in \"The flag that arrived first\". What's new here: the other reader is a **device**, so the fix is a different one.",
      watch: "which of the two writes the GPU sees first.",
    },
    { kind: "scene", title: "The doorbell overtook the job", scene: "doorbell-early" },
    {
      kind: "scene",
      title: "Don't the caches agree?",
      md: "The GPU read an old `len`. Shouldn't the caches prevent that? Below is the **cache line** that holds our job, the small block that caches copy, as two cores see it. Try to catch an old value: Core 0 reads, Core 1 reads, Core 0 writes, Core 1 reads.",
      scene: "doorbell-copies",
    },
    {
      kind: "steps",
      title: "Put a barrier between",
      md: "The caches agree, but our new `len` hadn't reached a cache when the doorbell rang. We need the two writes to **stay in order**. In Linux, `writel()` does that. Lines 1 and 2 are the C. Below them is what the Arm core runs, shortened.",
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
          md: "`writel()` is how the kernel writes a register. On Arm it's two things: a **barrier**, then the write.",
          line: 2,
        },
        {
          md: "`dmb` is the barrier. Writes above this line must be seen before writes below it. In `oshst`, `st` means writes only, and `osh` means the order holds for **devices** too, not just for cores.",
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
      md: "Our driver rang the doorbell with `writel_relaxed(1, doorbell)`. That writes the register and promises **no order** with normal memory.\n\nWhich change makes the GPU read our new `len`?",
      choices: [
        {
          md: "Put `barrier();` before `writel_relaxed(1, doorbell);`",
          verdict: "Still too early",
          right: false,
          why: "`barrier()` only stops the **compiler** from moving lines. It adds no instruction, so the core may still let the doorbell overtake `len`.",
        },
        {
          md: "Keep `writel_relaxed(1, doorbell);` then `readl(doorbell);`",
          verdict: "Too late",
          right: false,
          why: "Reading the doorbell back makes sure that it has rung. By then the GPU may already have read `0x0200`.",
        },
        {
          md: "Use `writel(1, doorbell);`",
          verdict: "In order",
          right: true,
          why: "Its barrier sits between our two writes. When the doorbell rings, the GPU can see the new `len` and copies all `0x1000` bytes.",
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
          md: "Then `status` reaches the core, and it's 1. The guess was right, so the core **keeps** the `copied` it loaded before.",
          line: 7,
          type: "got",
          hex: "00000200",
          hot: 8,
        },
      ],
      end: "The GPU wrote in order. The driver read out of order.",
    },
    {
      kind: "fix",
      title: "Read it in order",
      md: "The driver got the old `copied`, although the GPU had said that our job was done. What makes the two **reads** stay in order?",
      choices: [
        {
          md: "Nothing to add: the `if` already orders them",
          verdict: "Still old, sometimes",
          right: false,
          why: "On Arm, an `if` doesn't put two **reads** in order. The core may load `copied` before it knows the answer to the `if`.",
        },
        {
          md: "Only change the check: `if (READ_ONCE(job->status) == 1)`",
          verdict: "No promise",
          right: false,
          why: "`READ_ONCE()` makes the compiler read `status` exactly once. It promises nothing about `copied`. In a normal Arm build both are still plain reads, and the second may run early.",
        },
        {
          md: "Put `dma_rmb();` between the two reads",
          verdict: "In order",
          right: true,
          why: "It's a barrier for **reads** of memory shared with a device. `copied` is now read after `status`, so when `status` is 1, the driver gets `0x1000`.",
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
