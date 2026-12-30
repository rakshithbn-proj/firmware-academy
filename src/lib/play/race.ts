import type { PlayLesson } from "./types";

// Screen order from docs/superpowers/specs/2026-12-29-week-2-lesson-scripts.md, lesson 5. claim() and clear() compiled with
// GCC 13.3 at -O2. The report was reproduced in a run where the threads got buffers 2 and 3; line numbers and address are the
// written lesson's, except the last digit: an int array of 16 bytes starts at ...0, so used[2] is at ...8.
export const raceDebugging: PlayLesson = {
  slug: "concurrency-bug-debugging",
  title: "The bug that hid when you looked",
  minutes: 5,
  thread: { name: "buffer 2", md: "the one both threads want" },
  screens: [
    {
      kind: "context",
      where: "A computer running a program that draws images. You look after the code that hands out **memory** for them.",
      happening:
        "Two threads, A and B, each need a free buffer for an image. They call `claim()` to get one. Buffers 0 and 1 are in use, so **buffer 2** is next. Once in a while both threads get it, and one image shows the other's pixels. A colleague added a print to look closer, and the bug **vanished**. You'll follow buffer 2 through the whole lesson.",
      words: [
        { term: "Thread", meaning: "a part of a program that runs at the same time as the other parts." },
        { term: "Buffer pool", meaning: "a few pieces of memory that are used again and again. Ours has four buffers, 0 to 3, and each holds one image." },
        { term: "Race", meaning: "a bug that depends on which thread gets there first." },
      ],
      why: "Drivers and firmware do many things at once. A race may show up **once a week** for a customer, and never on your desk.",
      watch: "the gap between two lines of `claim()`.",
    },
    {
      kind: "scene",
      title: "Make it happen",
      md: "The print hid the bug, so run the threads by hand. `claim()` **checks** for a free buffer, then **marks** it as used. Tap **A: next line** twice to see it once. Then start again, and mix the taps so that **both** threads take buffer 2.",
      scene: "race-schedule",
    },
    {
      kind: "scene",
      title: "Make it happen often",
      md: "By hand, you could stop a thread in the **window**, the gap between check and mark. In the real program that gap is a few instructions long, and even a print can shift the timing and hide the bug. So make the gap longer. Tap each of the three: nothing, `sched_yield()` (it lets the other thread go first), and a delay.",
      scene: "race-window",
    },
    {
      kind: "steps",
      title: "Let a tool find it",
      md: "The delay worked because you guessed the right place. **ThreadSanitizer** is a tool you build into the program with `-fsanitize=thread`, and it doesn't need a guess. This is its report on `claim()`, shortened.",
      code: "ThreadSanitizer: data race\n Read of size 4\n  at 0x559072210138 by thread T1:\n  #0 claim  pool.c:17\n Previous write of size 4\n  at 0x559072210138 by thread T2:\n  #0 claim  pool.c:20",
      steps: [
        {
          md: "A **data race**: two threads use the same memory, at least one of them writes, and nothing decides who goes first.",
          line: 1,
        },
        {
          md: "`T1` is our thread A. It **read** at line 17 of `pool.c`. That's the check, `if (!used[i])`.",
          line: 4,
          type: "addr",
          hex: "559072210138",
        },
        {
          md: "`T2` is thread B. Before that, it **wrote** at line 20. That's the mark, `used[i] = 1`. The address is the same: it's `used[2]`, the mark for buffer 2.",
          line: 7,
          type: "addr",
          hex: "559072210138",
        },
        {
          md: "In this run the images came out **right**. B marked buffer 2 first, so A saw that and took buffer 3. The tool can still report the race, because nothing in the code puts the two lines **in order**, such as making B wait until A is done.",
          line: 1,
        },
      ],
      end: "The code has to run, but the bug doesn't have to happen.",
    },
    {
      kind: "steps",
      title: "One thread at a time",
      md: "The report names two lines: check and mark. No other thread may get in between. A **lock** can do that. Here it is in `claim()`, shown for buffer 2 only.",
      code: "lock(&pool_lock);\nif (!used[2])     /* check */\n    used[2] = 1;  /* mark */\nunlock(&pool_lock);",
      steps: [
        { md: "Thread A takes the **lock**. It's free, so A goes on to the check.", line: 1 },
        { md: "B comes to the same line, but the lock is taken. So B **waits** here. It can't check yet.", line: 1 },
        { md: "A checks and marks buffer 2. The window is still there, but nobody else can get into it.", line: 3 },
        { md: "A **releases** the lock. Now B can take it.", line: 4 },
        { md: "B checks buffer 2 and sees that it's in use. So B goes on to buffer 3.", line: 2 },
      ],
      end: "Whoever has the lock finishes both lines before anyone else starts.",
    },
    {
      kind: "fix",
      title: "Close the window",
      md: "Colleagues suggest three fixes for `claim()`. Which one makes sure only **one** thread gets buffer 2?",
      choices: [
        {
          md: "Take the lock after the check, just for the mark",
          verdict: "Still broken",
          right: false,
          why: "Both threads can still **check** before either one marks. Then they take turns marking the same buffer 2.",
        },
        {
          md: "Take the lock before the check, release it after the mark",
          verdict: "One owner each",
          right: true,
          why: "Check and mark now happen as **one step**. The second thread can't check until the first has marked buffer 2, so it takes buffer 3. Even with the delay still in, it stops failing.",
        },
        {
          md: "Leave the print in, since the bug is gone",
          verdict: "Only hidden",
          right: false,
          why: "The print only changed the **timing**. The window is still there, and a faster computer or a busier day can bring the bug back.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Same pool, one more trap",
      md: "Two threads can't get buffer 2 any more. Then a colleague makes `claim()` wipe the old pixels with `clear()`, and the program **hangs**: it stops and never goes on. Below `claim()` is thread A's **backtrace**, the calls it's inside.",
      code: "lock(&pool_lock);\n/* check and mark, as before */\nclear(i);  /* locks pool_lock too */\nunlock(&pool_lock);\n\n#0 lock(&pool_lock)\n#1 clear(2)\n#2 claim()",
      steps: [
        {
          md: "Read a backtrace from the bottom. A is inside `claim()`. It took `pool_lock`, then checked and marked buffer 2. So far, so good.",
          line: 8,
        },
        { md: "`claim()` then called `clear(2)`, which wipes buffer 2. It hasn't reached `unlock` yet, so A **still holds the lock**.", line: 7 },
        {
          md: "Other code calls `clear()` too, so it takes `pool_lock` itself. The lock is taken, so A waits here for its owner to release it.",
          line: 6,
        },
        {
          md: "The owner is **A itself**. With a normal lock, it waits forever: `unlock` comes after `clear()`, and `clear()` never returns.",
          line: 4,
        },
        { md: "Thread B wants a buffer too. It waits at the first line of `claim()`, for A. Now **nobody moves**.", line: 1 },
      ],
      end: "A is waiting for a lock that only A can release.",
    },
    {
      kind: "fix",
      title: "Get it moving again",
      md: "A holds `pool_lock` and waits for it. Other code needs `clear()` to keep taking that lock.\n\nWhat ends the hang and still gives buffer 2 to only **one** thread?",
      choices: [
        {
          md: "In `clear()`, stop waiting after 10 ms, then try again",
          verdict: "Still hangs",
          right: false,
          why: "`claim()` holds the lock all that time. A gives up, tries again and waits for **itself** every time.",
        },
        {
          md: "Take the lock out of `claim()` again",
          verdict: "The first bug is back",
          right: false,
          why: "It doesn't hang any more. But the **window** is open again, so both threads can get buffer 2.",
        },
        {
          md: "In `claim()`, release the lock first, then call `clear(i)`",
          verdict: "Runs, one owner each",
          right: true,
          why: "Buffer 2 is already **marked as ours**, so nobody else can claim it while we wipe it. And `clear()` finds the lock free, or waits for a thread that will release it.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you debug a race that shows up once a week?",
      answer:
        "First I make it **frequent**. I guess where the window is, for example between checking that a buffer is free and marking it as used, and put a **delay** there. If it now fails almost every time, I've found the place. If the rate doesn't rise, I guessed wrong.\n\nI also run **ThreadSanitizer**. It can report the race even in a run that came out right.\n\nThen I fix it: check and mark under **one lock**. I don't call code that takes the same lock while I hold it, or the thread waits for itself. If something hangs, I read a backtrace of every thread.\n\nLast, I prove the fix with the **delay still in**. If it fails almost every time without the fix and never with it, I trust it. I never ship a print or a delay as the fix.",
      left: "two locks taken in opposite order, how many clean runs prove a fix, and races between a task and an interrupt",
    },
  ],
};
