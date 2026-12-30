import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md. `invalidate` and `clean` stand for CMSIS's
// SCB_InvalidateDCache_by_Addr and SCB_CleanDCache_by_Addr on a Cortex-M7, which has lines of 32 (0x20) bytes.
export const caches: PlayLesson = {
  slug: "caches-and-coherency",
  title: "The message that stayed old",
  minutes: 6,
  thread: { name: "buffer", md: "`buf`, where each message arrives" },
  screens: [
    {
      kind: "context",
      where: "Inside the graphics card, on its small controller. You're writing its **firmware**, the program that runs there.",
      happening:
        "The computer sends messages such as \"copy this image\". Each one lands in the same buffer in memory, `buf`. A new message says `len = 0x1000`: copy that many bytes. But the firmware reads `0x0200`, the `len` from the message before. You'll follow this one buffer through the whole lesson.",
      words: [
        { term: "Cache", meaning: "small, fast memory next to the processor, the **CPU**. It keeps copies of what the CPU used lately." },
        { term: "Line", meaning: "the piece a cache copies at once. On this chip it's `0x20` bytes." },
        { term: "DMA engine", meaning: "hardware that writes messages into memory by itself. It does **not** look in the cache." },
      ],
      why: "Every driver and firmware shares memory with hardware like this. The bug is **old data, now and then**, and the code looks right.",
      watch: "who has a copy, and who knows about it.",
    },
    { kind: "scene", title: "The answer it already had", scene: "stale-read" },
    {
      kind: "scene",
      title: "Throw the copy away",
      md: "To **invalidate** means to throw the cache's copy away. Tap these in order: CPU reads, Message arrives, CPU reads. That's the bug. Then tap Invalidate, and CPU reads.",
      scene: "stale-invalidate",
    },
    {
      kind: "fix",
      title: "Where does it go?",
      md: "In the code, that's a call: `invalidate(buf)`. The firmware starts the DMA engine, waits until the message has arrived, and then reads `len`. Where do you put the call?",
      choices: [
        {
          md: "After reading `len`",
          verdict: "Too late",
          right: false,
          why: "The cache has already answered that read with its old copy. Throwing it away now only helps the next read.",
        },
        {
          md: "Nowhere. Just read `len` twice",
          verdict: "Old both times",
          right: false,
          why: "Reading doesn't make a copy newer. The cache still has the line, so it gives the same old answer again.",
        },
        {
          md: "After the message has arrived, before reading `len`",
          verdict: "Reads 0x1000",
          right: true,
          why: "The old copy is gone, so the read has to go to memory. The new message is already there.",
        },
      ],
    },
    { kind: "scene", title: "Same buffer, one more trap", scene: "stale-count" },
    {
      kind: "fix",
      title: "Save the counter",
      md: "The invalidate is needed, but it also throws `count` away. A line has `0x20` bytes, and `buf` has `0x30`. Each word here is `0x10` bytes:\n\n```text\nline 1:  buf   buf\nline 2:  buf   count\n```\n\nHow do you save `count`?",
      choices: [
        {
          md: "Invalidate only the `0x30` bytes of `buf`",
          verdict: "Still lost",
          right: false,
          why: "That's what the call was asked to do. But a cache only throws away **whole lines**, and `count` is in the same line as the end of `buf`.",
        },
        {
          md: "Make `buf` `0x40` bytes, starting at the start of a line",
          verdict: "Saved",
          right: true,
          why: "Now `buf` fills exactly two lines, and nothing else fits in them. `count` lives in another line, which nobody throws away.",
        },
        {
          md: "Read `count` again after the invalidate",
          verdict: "Still lost",
          right: false,
          why: "The new value was only in the cache. After the invalidate, a read gets the old one from memory.",
        },
      ],
    },
    {
      kind: "steps",
      title: "The whole receive",
      md: "Here's the code with both fixes. There's one more `invalidate`, **before** the message arrives. Let's see why.",
      code: "static u8 buf[0x40]\n    __attribute__((aligned(0x20)));\n\ninvalidate(buf);\nstart_dma(buf);\nwait_done();\ninvalidate(buf);\nuse(buf);",
      steps: [
        { md: "`aligned(0x20)` makes `buf` start at the start of a line, and `0x40` bytes fill two lines. So `buf` shares its lines with nobody.", line: 2 },
        { md: "This is the call you placed. The message is in memory, and the old copies go away. On a real chip like ours its name is `SCB_InvalidateDCache_by_Addr`.", line: 7 },
        {
          md: "Now the extra one. Say the CPU wrote into `buf` earlier. Like `count`, that write may still be only in the cache. It goes to memory when the cache needs the room. That could be **just after the new message arrived**, right on top of it. Then memory has the old value.",
          line: 4,
          type: "mem",
          hex: "00000200",
          hot: 8,
        },
        { md: "Throw it away first, and nothing is left that could land on the message. The new value stays in memory.", line: 4, type: "mem", hex: "00001000" },
        {
          md: "Then why not only the first one? While the message arrives, the CPU may fetch lines **ahead of time**, in case it needs them soon. That can put an old copy back into the cache. So the second call stays.",
          line: 7,
          type: "cache",
          hex: "00000200",
          hot: 8,
        },
        { md: "Now the read goes to memory. The firmware gets the new `len` and copies the whole image.", line: 8, type: "len", hex: "00001000" },
      ],
      end: "Invalidate before, so nothing lands on the message. Invalidate after, so you read the new one.",
    },
    {
      kind: "steps",
      title: "Sending goes the other way",
      md: "The image is copied. The firmware writes an answer into the same buffer, and the DMA engine **reads** it from memory and sends it. We'll follow what's in memory.",
      code: "buf[0] = 1;      /* done */\nclean(buf);\nstart_dma(buf);",
      steps: [
        { md: "The CPU writes 1. As with `count`, the write stays in the cache. Memory still has the old byte.", line: 1, type: "mem", hex: "00" },
        { md: "To **clean** means to write changed lines to memory now. The cache keeps its copy, and the two are the same.", line: 2, type: "mem", hex: "01" },
        { md: "The DMA engine reads memory and sends the 1. Without the clean, it would have sent the old byte.", line: 3, type: "mem", hex: "01" },
        { md: "An `invalidate` here would be wrong: it would throw our answer away before anyone saw it.", line: 2 },
      ],
      end: "The hardware writes: invalidate. The hardware reads: clean.",
    },
    {
      kind: "aloud",
      question: "Your DMA receive buffer sometimes has old data on a Cortex-M7 (a controller like ours). What's going on?",
      answer:
        "The DMA engine writes to memory and doesn't look in the CPU's **cache**. So the CPU can still read an old copy.\n\nI **invalidate** the buffer before the transfer, so that no older write can land on top of the new data. I invalidate it again after the transfer, before the CPU reads it. When the hardware is the one that reads, I **clean** first, so that memory has what the CPU wrote.\n\nAll of this works on whole **lines**, `0x20` bytes here. So the buffer has to start at a line and fill whole lines. If it doesn't, an invalidate can also destroy a neighbour's newest value.",
      left: "how an address finds its place in a cache, memory that is never cached, chips that keep caches and DMA in agreement, and what Linux does for you",
    },
  ],
};
