import type { PlayLesson } from "./types";

// Outline approved in docs/superpowers/specs/2026-12-29-week-2-lesson-scripts.md. Both orders of the worker's lines, the
// handler's three lines and the final claim loop were compiled with GCC 13.3 at -O2 for 32-bit RISC-V and arm64.
export const lockFree: PlayLesson = {
  slug: "lock-free-programming",
  title: "Four slots, no lock",
  minutes: 5,
  thread: { name: "ring", md: "4 slots, the next is `head & 3`" },
  screens: [
    {
      kind: "context",
      where:
        "Inside the graphics card, the **GPU**. You're the **firmware**: the program on a small controller in there. The controller has **one core**, so it does one thing at a time.",
      happening:
        "The computer's driver sends you jobs, such as \"copy this image\". A new one can arrive while you're still busy, so jobs wait in a **ring**: four slots, used in turn. You'll follow this one ring through the whole lesson.",
      words: [
        { term: "Interrupt handler", meaning: "a small function that hardware starts at once, in the middle of other code. Ours puts each new job in the ring." },
        { term: "Worker", meaning: "your main loop. It takes jobs out and runs them. While a handler runs, the worker is paused." },
        { term: "Lock", meaning: "makes others wait until you're done. Not here: the handler would wait for the worker, and the worker can't run until the handler returns." },
      ],
      why: "Firmware hands work from interrupts to a main loop all day. One line in the wrong place **loses a job** now and then, with no error.",
      watch: "when a slot is given back.",
    },
    {
      kind: "scene",
      title: "Run the ring",
      md: "Here's that ring, still empty. `head` counts jobs **added**, `tail` counts jobs **finished**, and both only go up. Add jobs until one is refused. Then take one, and add again.",
      scene: "ring-run",
    },
    { kind: "scene", title: "The slot given back too early", scene: "ring-early" },
    {
      kind: "steps",
      title: "Run it, then free it",
      md: "The worker freed slot 0 before it ran `0xA1`. Here's the full ring again, with the worker's lines in the **right order**.",
      code: "u32 t = tail;\nif (t != load_acquire(&head)) {\n    run(&slot[t & 3]);\n    store_release(&tail, t + 1);\n}",
      steps: [
        { md: "No job is finished yet, so `tail` is 0. The next job to run is in slot 0.", line: 1, type: "tail", hex: "00000000" },
        {
          md: "Four jobs were added. `head` isn't equal to `t`, so there's work to do. **Acquire** means: read the slot only after this line.",
          line: 2,
          type: "head",
          hex: "00000004",
        },
        {
          md: "The worker runs `0xA1` straight from slot 0. If an interrupt lands now, `head - tail` is still 4. The handler refuses `0xA5`, and `0xA1` is safe.",
          line: 3,
          type: "tail",
          hex: "00000000",
        },
        { md: "Only now does `tail` go up. Slot 0 is free, and the next interrupt may use it.", line: 4, type: "tail", hex: "00000001" },
        {
          md: "With a plain `tail = t + 1`, the compiler may move this line **up** if it can see inside `run()`. **Release** forbids that: everything above it is done first.\n\n`store_release` and `load_acquire` are our short names for C's `atomic_store_explicit` and `atomic_load_explicit`.",
          line: 4,
        },
      ],
      end: "The slot is the worker's until tail moves. So tail moves last.",
    },
    {
      kind: "fix",
      title: "Pick the fix",
      md: "You've seen the right order for our ring. In a review, colleagues suggest other ways to save `0xA1`. Which change would you ship?",
      choices: [
        {
          md: "Keep the old order, but give the ring 8 slots",
          verdict: "Rarer, not fixed",
          right: false,
          why: "When 8 jobs are waiting, the ring is full again. An interrupt in the same place still overwrites the job that's about to run.",
        },
        {
          md: "Keep the old order, but hold a **lock** around both lines. The handler waits for it",
          verdict: "Hangs",
          right: false,
          why: "Say the interrupt lands while the worker holds the lock. The handler waits for the worker, and the worker can't run until the handler returns.",
        },
        {
          md: "`run(&slot[t & 3]);` first, then `store_release(&tail, t + 1);`",
          verdict: "Every job is safe",
          right: true,
          why: "While `0xA1` runs, the ring still counts as full. The handler refuses `0xA5`, and the driver can send it again later. Refused isn't lost: the handler knows about it.",
        },
      ],
    },
    {
      kind: "scene",
      title: "Same ring, one more trap",
      md: "The worker's order is fixed. Now a **second, more urgent handler** can interrupt the first one while it adds `0xA6` to our ring. The second adds `0xA7`. Find the two spots that **lose a job**.",
      scene: "ring-two",
    },
    {
      kind: "fix",
      title: "Two handlers, one slot",
      md: "In both gaps, the two handlers used slot 1. **Compare-and-swap** can prevent that: it stores `h + 1` in `head` only if `head` still equals `h`. If not, it fails and gives you the new `head`, so you can try again.\n\nWhich order keeps every job?",
      choices: [
        {
          md: "In a loop: check for room, fill the slot, compare-and-swap `head`",
          verdict: "Still loses a job",
          right: false,
          why: "The second handler can land just before the first fills slot 1. It puts `0xA7` there, and the first writes `0xA6` over it. The swap then fails, but `0xA7` is already gone.",
        },
        {
          md: "In a loop: check for room, compare-and-swap `head`. After the loop: fill the slot",
          verdict: "Both jobs are kept",
          right: true,
          why: "Now you **claim** the slot before you write to it. `head` moves before the slot is filled, but the worker can't see that: it can't run until both handlers return. With several cores it could, so each slot would also need its own \"filled\" mark.",
        },
        {
          md: "Check for room once. In a loop: compare-and-swap `head`. After the loop: fill the slot",
          verdict: "Breaks when almost full",
          right: false,
          why: "Say one slot is free, and the second handler takes it. The first one's swap fails, and it tries again without checking. It claims a slot that's still in use and overwrites that job.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Design a queue between an interrupt handler and a task, without a lock.",
      answer:
        "A handler can't wait for a lock: the task holding it can't run until the handler returns. So I'd use a **ring** with two counters. Only the handler writes `head`, and only the task writes `tail`. Full is `head - tail == 4`, empty is `head == tail`. A full ring refuses the job.\n\nThe handler fills the slot, then stores `head` with **release**. The task runs the job, and only then stores `tail` with release. Each reads the other's counter with **acquire**.\n\nIf two handlers add jobs, I'd give each its own ring, or block interrupts for those few lines. Or I'd claim the slot with **compare-and-swap** and then fill it, with the full check inside the loop:\n\n```c\nu32 h = head;\ndo {\n    if (h - tail == 4)\n        return false; /* full */\n} while (!\n    atomic_compare_exchange_weak(\n        &head, &h, h + 1));\nslot[h & 3] = *job;\nreturn true;\n```\n\nThat's enough on one core. With several, each slot also needs its own \"filled\" mark.",
      left: "false sharing, the ABA problem, and a queue for many producers and consumers",
    },
  ],
};
