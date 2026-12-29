import type { PlayLesson } from "./types";

// Outline approved in docs/superpowers/specs/2026-12-29-week-1-lesson-scripts.md. `start()` and its fixes, and the
// `size` checks, were compiled with GCC 13.3 for x86-64 and 32-bit RISC-V.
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
    {
      kind: "steps",
      title: "Where the check went",
      md: "Our check didn't help, because of a rule of C. Breaking one is called **undefined behaviour**: C promises nothing about the result, and the compiler assumes it never happens. Here's `start()`, line by line.",
      code: "int start(struct job *job)\n{\n    int ring = job->ring;\n    if (!job)\n        return -EINVAL;\n    return ring;\n}",
      steps: [
        {
          md: "Reading through NULL is undefined behaviour. This line reads through `job`, so the compiler decides that `job` **isn't NULL**.",
          line: 3,
        },
        {
          md: "The same C is built two ways: for the firmware, and for the Linux kernel, which our driver is part of. The firmware is built with `-O2`, which asks for fast code. There, the check can never be true now. The compiler **deletes** it.",
          line: 4,
          gone: [4, 5],
        },
        {
          md: "The kernel build uses `-fno-delete-null-pointer-checks`. That **flag**, a build setting, keeps the check.",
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
    {
      kind: "steps",
      title: "Another check that vanishes",
      md: "NULL isn't the only case. Before the firmware adds 1 to our job's `size`, it checks if there's still room.",
      code: "/* no room to add 1? */\nif (job->size + 1 < job->size)\n    return -EINVAL;",
      steps: [
        { md: "`size` is an `int`. It can't go higher than `0x7FFFFFFF`. Say our job's `size` is already there.", line: 2, type: "int", hex: "7FFFFFFF" },
        {
          md: "Add 1, and on most chips the number **wraps round**: these bits mean -2,147,483,648. That's smaller, so the check seems to work.",
          line: 2,
          type: "int",
          hex: "80000000",
          hot: 1,
        },
        {
          md: "But in C, an `int` must never go past its top. That's **undefined behaviour** too. So the firmware build assumes that `size + 1` is always bigger, and **deletes** the check.",
          line: 1,
          gone: [2, 3],
        },
        { md: "The kernel has a flag for this as well, `-fno-strict-overflow`. It says that numbers do wrap round, so there the check stays.", line: 2 },
      ],
      end: "A check mustn't break the rule that it's checking.",
    },
    {
      kind: "fix",
      title: "Pick the check that stays",
      md: "The firmware must refuse our job when its `size` is at the top, `0x7FFFFFFF`. Which check works in **both** builds?",
      choices: [
        {
          md: "`if (job->size + 1 <= job->size)`",
          verdict: "Deleted",
          right: false,
          why: "It still adds first. The firmware build assumes the sum is always bigger, so this can never be true.",
        },
        {
          md: "`if (job->size + 1 < 0)`",
          verdict: "Misses our job",
          right: false,
          why: "It still adds first. The firmware build assumes the sum doesn't wrap round, so at the top it doesn't count as negative.",
        },
        {
          md: "`if (job->size == 0x7FFFFFFF)`",
          verdict: "Works in both",
          right: true,
          why: "It only compares. Nothing goes past the top, so no rule is broken and there's nothing to delete.",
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
          md: "Mark the job as done yourself, just before returning",
          verdict: "Still written late",
          right: false,
          why: "The handler doesn't look at that. It still has the old address, so a late answer still writes there.",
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
        "It's code the C standard makes no promises about, such as an `int` going past its top (**signed overflow**) or reading through a NULL pointer. The compiler **assumes it never happens**, so it can delete a NULL check that comes after the pointer was used.\n\nThe Linux kernel turns some of that off with flags such as `-fno-delete-null-pointer-checks`. The early read can still crash, so I **check before I read**.\n\nUsing memory after its **lifetime** is undefined too. Say a job is on the driver's stack and the wait for it times out. Before the function returns, I take the job away from the interrupt handler, under the same lock. Otherwise a late interrupt writes into memory that something else now uses.",
      left: "reading memory as the wrong type, how this differs from implementation-defined behaviour, `memcpy` for reading types, and tools that find these bugs",
    },
  ],
};
