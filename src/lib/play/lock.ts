import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md.
export const kernelLocking: PlayLesson = {
  slug: "kernel-locking",
  title: "The read that waited for itself",
  minutes: 6,
  thread: { name: "pending", md: "the new events that nobody has read" },
  screens: [
    {
      kind: "context",
      where: "A Linux board with several processor cores. Your driver collects events from a device, and programs read them.",
      happening:
        "It runs well for weeks. Then one core is at **100 %** and never comes back. No crash, no message, just a core that does nothing useful. You'll follow the driver's one shared number, `pending`, through the whole lesson.",
      words: [
        { term: "Lock", meaning: "only one can hold it. Whoever wants it too has to wait." },
        { term: "Spinlock", meaning: "a lock whose waiting is a tight loop: free now? free now? The core does nothing else." },
        { term: "Interrupt handler", meaning: "a function of the driver that Linux calls at once when the device has an event. What that core was doing has to wait." },
      ],
      why: "\"Which lock do you take, and why?\" comes up in every Linux driver interview.",
      watch: "who holds the lock, and on which core.",
    },
    { kind: "scene", title: "One at a time", scene: "lock-two" },
    { kind: "scene", title: "On the same core", scene: "lock-same" },
    {
      kind: "steps",
      title: "Lock, with interrupts off",
      md: "The way out: while `read()` holds the lock, no handler may start on **its own core**.",
      code: "/* read() */\nspin_lock_irqsave(&lock, flags);\nevents = pending;\npending = 0;\nspin_unlock_irqrestore(&lock, flags);\n\n/* the handler */\nspin_lock(&lock);\npending |= NEW_EVENT;\nspin_unlock(&lock);",
      steps: [
        { md: "This switches interrupts off on this core, and **then** takes the lock. `flags` notes how they were before.", line: 2 },
        { md: "Read the events and clear them. If the device has a new one now, the hardware remembers it.", line: 3 },
        { md: "Free the lock, and switch interrupts back to how they were. Now the handler starts.", line: 5 },
        { md: "The handler finds the lock free. Or another core holds it, and that one is done in a moment.", line: 8 },
        { md: "The plain call is enough here, because interrupts are already off while a handler runs.", line: 8 },
      ],
      end: "Keep it short: others spin while you hold the lock. For work that has to wait a long time, Linux has another lock, the mutex.",
    },
    {
      kind: "fix",
      title: "One more function",
      md: "Programs can now also call `clear()`, which sets `pending` to 0. The handler still adds to it. What does `clear()` need?",
      choices: [
        {
          md: "`spin_lock()`, the short one",
          verdict: "Hangs one day",
          right: false,
          why: "The handler can interrupt `clear()` on its own core, exactly as it did with `read()`. Then it waits for a lock that never gets free.",
        },
        {
          md: "`spin_lock_irqsave()`",
          verdict: "Safe",
          right: true,
          why: "The rule is about the **handler**: if it takes a lock, everybody else has to take that lock with interrupts off.",
        },
        {
          md: "No lock. It only writes one number",
          verdict: "Loses events",
          right: false,
          why: "The handler reads `pending`, adds its event and writes it back. If `clear()` comes in between on another core, one of the two gets lost.",
        },
      ],
    },
    { kind: "scene", title: "Same driver, one more trap", scene: "lock-order" },
    {
      kind: "fix",
      title: "Two locks",
      md: "`read()` takes `events`, then `config`. `setup()` takes `config`, then `events`. How do you make sure that they never wait for each other?",
      choices: [
        {
          md: "Let `setup()` wait a millisecond before it starts",
          verdict: "Rarer, not gone",
          right: false,
          why: "Now it happens once a year, at a customer's. The two orders are still there.",
        },
        {
          md: "Both take `config` first, and then `events`",
          verdict: "Never again",
          right: true,
          why: "Whoever has the first lock also gets the second. **One order**, written down next to the locks, for everybody.",
        },
        {
          md: "Take both locks with interrupts off",
          verdict: "Still stuck",
          right: false,
          why: "That keeps handlers away on the same core. Here, two **different** cores wait for each other.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "One core is at 100 %, and your driver doesn't answer any more. What do you suspect?",
      answer:
        "A core that is busy and gets nothing done is probably **spinning on a lock**.\n\nFirst I check who shares the data. If an interrupt handler takes the lock, everybody else must take it with `spin_lock_irqsave()`. Otherwise the handler interrupts the holder on the same core, and waits for ever.\n\nThen I look for two locks that are taken in **different orders**. The fix is one order for everybody.\n\nI don't wait for the hang. I test on a kernel with **lockdep** (`CONFIG_PROVE_LOCKING`). It reports both mistakes as soon as it sees the two orders, even if nothing ever got stuck.",
      left: "the mutex, RCU for data that is mostly read, and how to read a lockdep report",
    },
  ],
};
