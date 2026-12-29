import type { PlayLesson } from "./types";

// Screen order from docs/superpowers/specs/2026-12-29-week-2-lesson-scripts.md. The times come from priority-model.ts.
// Mutexes and binary semaphores checked in FreeRTOS V11.1.0 (semphr.h, queue.c).
export const priorityInversion: PlayLesson = {
  slug: "priority-inversion",
  title: "The urgent task that had to wait",
  minutes: 5,
  thread: { name: "Guard", md: "most urgent, can wait only 10 ms" },
  screens: [
    {
      kind: "context",
      where:
        "Inside the graphics card, the **GPU**. You write the **firmware**: the program on a small controller in there. The controller has **one core**, so it runs one thing at a time.",
      happening:
        "Three tasks share that core. **Guard** reads the temperature sensor, so the GPU doesn't overheat. **Copy** moves our image. **Log** reads the same sensor to keep a record. You'll follow these three through the whole lesson.",
      words: [
        { term: "Task", meaning: "one job with its own code. Tasks take turns on the core." },
        { term: "Priority", meaning: "how urgent a task is. Guard is high, Copy is medium, Log is low." },
        {
          term: "Lock",
          meaning: "only one task can have it at a time. Ours protects the **bus**, the wires to the sensor. Copy never needs it.",
        },
      ],
      why: "Firmware has **deadlines**. Guard must get the lock within **10 ms** (milliseconds) of asking, or it may see the heat too late.",
      watch: "which task Guard is really waiting for.",
    },
    {
      kind: "scene",
      title: "Be the scheduler",
      md: "Our three tasks need someone to pick who runs. That's you, the **scheduler**. One rule: tap the most urgent task that's **ready**. A task that's asleep or waiting isn't.",
      scene: "priority-schedule",
    },
    {
      kind: "steps",
      title: "Who was Guard waiting for?",
      md: "You followed the rule, and Guard was still late. Here's what happened, line by line.",
      code: " 0 ms  Log    takes the lock\n 1 ms  Guard  wants it, waits\n 2 ms  Copy   runs for 12 ms\n14 ms  Log    runs again\n15 ms  Log    gives the lock back\n15 ms  Guard  gets the lock",
      steps: [
        {
          md: "Log must run for 3 ms before it gives the lock back. Our lock is a **binary semaphore**: a flag that's free or taken, with no record of **who** took it.",
          line: 1,
        },
        { md: "Guard wants the sensor too, so it waits for Log. That's normal. Log needs only 2 ms more.", line: 2 },
        {
          md: "Copy doesn't want the lock. But it's more urgent than Log, so it **interrupts** Log. The lock stays taken.",
          line: 3,
        },
        { md: "Log can go on only when Copy has finished. All that time, Guard waits too.", line: 4 },
        {
          md: "Guard asked at 1 ms and gets the lock at 15 ms. The most urgent task had to wait for a **less urgent** one that never touches the sensor. This is **priority inversion**.",
          line: 6,
        },
      ],
      end: "It really happened: in 1997 it kept resetting the Mars Pathfinder lander.",
    },
    {
      kind: "fix",
      title: "Get Guard the lock in time",
      md: "Guard was late because Copy could interrupt Log while Log had the lock. Which change stops that?",
      choices: [
        {
          md: "Raise Guard's priority",
          verdict: "Still 14 ms",
          right: false,
          why: "Guard is already the highest. It's **waiting** for the lock, so it can't run, whatever its priority.",
        },
        {
          md: "Keep the binary semaphore, but shorten Log's work",
          verdict: "Rarer, not gone",
          right: false,
          why: "Copy can still wake up while Log has the lock. It happens less often, but then Guard waits for all of Copy's 12 ms again.",
        },
        {
          md: "Use a mutex with priority inheritance: whoever has the lock borrows the priority of the task that waits for it",
          verdict: "In time: 2 ms",
          right: true,
          why: "A **mutex** is a lock that knows who has it. With **priority inheritance**, Log counts as high while Guard waits, so Copy can't interrupt. In FreeRTOS, a small system for running tasks, `xSemaphoreCreateMutex()` makes one. Pathfinder's lock was a mutex too, but with inheritance **switched off**.",
        },
      ],
    },
    { kind: "scene", title: "Lend it the priority", scene: "priority-lend" },
    { kind: "scene", title: "Same tasks, one more trap", scene: "priority-deadlock" },
    {
      kind: "fix",
      title: "Get them unstuck",
      md: "Guard took the bus lock, then wanted flash. Log took flash, then wanted the bus lock. Which change makes sure they can't get stuck?",
      choices: [
        {
          md: "Priority inheritance on **both** locks",
          verdict: "Still stuck",
          right: false,
          why: "Log is lifted to high, but it's still waiting for the bus lock. A task that's **waiting** can't run, however urgent it is.",
        },
        {
          md: "Every task takes the bus lock **first**, then the flash lock",
          verdict: "No deadlock",
          right: true,
          why: "Now both start with the bus lock. If Log has it, Guard waits **with nothing in its hands**. So Log can take flash, finish, and give both back.",
        },
        {
          md: "Raise Guard's priority",
          verdict: "Still stuck",
          right: false,
          why: "Guard is already the highest. It isn't waiting for its turn to run. It's waiting for a lock that Log can't give back.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What is priority inversion, and how do you prevent it?",
      answer:
        "A high-priority task waits for a lock that a low one holds. Then a **medium** task, which doesn't need the lock, interrupts the low one. Now the most urgent task waits for the medium one too, and nothing limits how long.\n\nI use a **mutex with priority inheritance**, not a binary semaphore. While the high task waits, the low one runs at its priority, so the medium one can't interrupt. I also keep the work under a lock short.\n\nInheritance doesn't prevent **deadlock**. For that, every task takes its locks in the **same order**.",
      left: "priority ceiling, waiting for a lock with a timeout, and giving each device one owner task",
    },
  ],
};
