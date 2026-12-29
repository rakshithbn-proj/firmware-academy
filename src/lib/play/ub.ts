import type { PlayLesson } from "./types";

// Outline approved in docs/superpowers/specs/2026-12-29-week-1-lesson-scripts.md. `start()` and its fixes, and the
// three checks in scenes/ub-compiler.tsx, were compiled with GCC 13.3 for x86-64 and 32-bit RISC-V.
export const undefinedBehaviour: PlayLesson = {
  slug: "ub-aliasing-lifetime",
  title: "The check that arrived too late",
  minutes: 5,
  thread: { name: "job", md: "draws one image, on ring `0x2`" },
  screens: [
    {
      kind: "context",
      where:
        "A computer with a graphics card, the **GPU**. The **driver** is the part of Linux that gives the GPU work. The **firmware** is the program running inside the GPU that does it.",
      happening:
        "An app wants an image drawn. The driver writes that work down in a small record called a **job**. You'll follow this one job through the whole lesson.",
      words: [
        { term: "Pointer", meaning: "the address of something in memory. In the code, `job` points to our job." },
        { term: "NULL", meaning: "a pointer to nothing. Its value is `0x0`." },
        { term: "Compiler", meaning: "turns C into the instructions a chip runs, and rewrites your code to make it faster." },
      ],
      why: "The compiler may **delete a safety check** you wrote. In a driver, that can crash the computer or let an attacker in.",
      watch: "the order of the lines.",
    },
    { kind: "scene", title: "It passed review", scene: "job-review" },
    { kind: "scene", title: "Be the compiler", scene: "be-the-compiler" },
    {
      kind: "steps",
      title: "Where the check went",
      md: "All three rounds had code that can break a rule of C. That's called **undefined behaviour**: C promises nothing about the result, and the compiler assumes it never happens. Here's round 1 again, line by line.",
      code: "int start(struct job *job)\n{\n    int ring = job->ring;\n    if (!job)\n        return -EINVAL;\n    return ring;\n}",
      steps: [
        {
          md: "Reading through NULL is undefined behaviour. This line reads through `job`, so the compiler decides that `job` **isn't NULL**.",
          line: 3,
        },
        {
          md: "In the firmware build, plain `-O2`, that means the check can never be true. The compiler **deletes** it.",
          line: 4,
          gone: [4, 5],
        },
        {
          md: "The kernel is built with `-fno-delete-null-pointer-checks`. That **flag**, a build setting, keeps the check.",
          line: 4,
        },
        {
          md: "But the read still runs when `job` is NULL. The driver reads address `0x0` and **crashes** here. The check can't help.",
          line: 3,
          type: "job",
          hex: "0000000000000000",
        },
        {
          md: "Linux's `tun` network driver had this bug in 2009 (**CVE-2009-1897**). An attacker could put their own data at `0x0`, so the read didn't crash. With the check deleted, they could take over the computer.",
          line: 4,
          gone: [4, 5],
        },
      ],
      end: "The flag saves the check, but the read still comes first.",
    },
    {
      kind: "fix",
      title: "Pick the fix",
      md: "`start()` reads `job->ring` before it checks for NULL. Which change makes it safe when there's no job?",
      choices: [
        {
          md: "Write the check as `if (job == NULL)`",
          right: false,
          why: "It means the same as `!job`, and the read still comes first. The firmware build deletes this one too.",
        },
        {
          md: "Build the firmware with `-fno-delete-null-pointer-checks` too",
          verdict: "Still reads NULL",
          right: false,
          why: "Now both builds keep the check, but both still read `job->ring` before it can help.",
        },
        {
          md: "Move `if (!job)` above `int ring = job->ring;`",
          right: true,
          why: "Without a job, `start()` returns the error before it reads anything. No rule is broken, so both builds keep the check.",
        },
      ],
    },
    { kind: "scene", title: "Same job, one more trap", scene: "late-reply" },
    {
      kind: "fix",
      title: "Stop the late write",
      md: "Our job's **lifetime** ended when the function returned. Using its memory after that is undefined behaviour too. Which change stops the handler from doing it?",
      choices: [
        {
          md: "Wait 10 seconds, not 100 ms",
          verdict: "Rarer, not fixed",
          right: false,
          why: "One answer that takes longer than 10 seconds, and it's back.",
        },
        {
          md: "Make the job `static`, so its memory is never reused",
          verdict: "New bug",
          right: false,
          why: "Now every call shares one job. A late answer to our job can mark the **next** one as done.",
        },
        {
          md: "Before returning, take the job's address away from the handler",
          right: true,
          why: "A late answer finds no job and writes nothing. Both sides must hold the same **lock**, so the function can't return while the handler is still writing.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What is undefined behaviour, and why does it matter in a driver?",
      answer:
        "It's code the C standard makes no promises about, such as signed overflow or reading through a NULL pointer. The compiler **assumes it never happens**, so it can delete a NULL check that comes after the pointer was used.\n\nThe Linux kernel turns some of that off with flags such as `-fno-delete-null-pointer-checks`. The early read can still crash, so I **check before I read**.\n\nUsing memory after its **lifetime** is undefined too. Say a job is on the driver's stack and the wait for it times out. Before the function returns, I take the job away from the interrupt handler, under the same lock. Otherwise a late interrupt writes into memory that something else now uses.",
      left: "how this differs from implementation-defined behaviour, `memcpy` for reading types, and tools that find these bugs",
    },
  ],
};
