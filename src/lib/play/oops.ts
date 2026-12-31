import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md. The report is the written lesson's, shortened, with the module's name changed.
export const oopsAnalysis: PlayLesson = {
  slug: "oops-analysis",
  title: "The crash that named its line",
  minutes: 6,
  thread: { name: "oops", md: "the report about `cat /dev/pump`" },
  screens: [
    {
      kind: "context",
      where: "A Linux computer with your new driver for a pump. You want to see if reading from it works.",
      happening:
        "You type `cat /dev/pump`. The answer is one word: **Killed**. And the kernel's log has thirty new lines, full of numbers. You need only a handful of them. You'll follow this one crash through the whole lesson.",
      words: [
        { term: "Kernel", meaning: "the core of Linux. Your driver runs inside it, so a mistake in the driver is a mistake in the kernel." },
        { term: "Oops", meaning: "that's really its name: the kernel's report about a mistake in its own code." },
        { term: "Pointer", meaning: "a variable that holds an address: where in memory something is." },
      ],
      why: "\"Here's an oops, walk me through it\" is one of the most common tasks in Linux driver interviews.",
      watch: "the first report, and three lines in it.",
    },
    { kind: "scene", title: "What just happened", scene: "oops-path" },
    {
      kind: "steps",
      title: "Read it from the top",
      md: "Out of thirty lines, start with these. Even here, you don't need every word:",
      code: "kernel NULL pointer dereference,\n  address: 0000000000000010\n#PF: supervisor write access\nOops: 0002 [#1]\nRIP: pump_read+0xd/0x28 [pump]\nCall Trace:\n vfs_read+0xb9/0x370\n ksys_read+0x6f/0xf0",
      steps: [
        { md: "The kernel has already guessed the kind: a pointer that was 0, a **null pointer**.", line: 1 },
        { md: "The address that didn't work. It's tiny, because it's 0 plus the place of a field.", line: 2, type: "addr", hex: "0000000000000010" },
        { md: "It was a **write**, and it came from the kernel, not from a program.", line: 3 },
        { md: "`#1` means: the first oops since the computer started. That's the part to remember here.", line: 4 },
        { md: "**Where** it happened: in the function `pump_read` of the module `pump` (that's your driver), `0xd` bytes from the function's start. The whole function has `0x28` bytes.", line: 5, type: "at", hex: "d" },
        { md: "And who called it. The newest is on top: a program's `read` went through the kernel to your driver.", line: 7 },
      ],
      end: "What, which address, and where. The rest of the thirty lines can wait.",
    },
    {
      kind: "fix",
      title: "Which line wrote?",
      md: "`stats` is 0. In it, `reads` is at `0x00`, `bytes` at `0x08` and `last_len` at `0x10`. The write went to address `0x10`. Which line was it?",
      choices: [
        {
          md: "`stats->reads = 1;`",
          verdict: "That's address 0",
          right: false,
          why: "`reads` is at the very start. 0 plus `0x00` is 0, and the report would say address 0.",
        },
        {
          md: "`stats->last_len = len;`",
          verdict: "That's the one",
          right: true,
          why: "0 plus `0x10` is `0x10`. The address in the report tells you **which field** it was, even before you look at the code.",
        },
        {
          md: "`stats->bytes = len;`",
          verdict: "That's address 8",
          right: false,
          why: "0 plus `0x08` is `0x08`. The report says `0x10`.",
        },
      ],
    },
    {
      kind: "steps",
      title: "From the place to the line",
      md: "The kernel's source has a script that turns `pump_read+0xd/0x28` into a line of C.",
      code: "$ ./scripts/faddr2line pump.ko \\\n    pump_read+0xd/0x28\npump_read at pump.c:24\n\n/* pump.c, line 24 */\nstats->last_len = len;",
      steps: [
        { md: "Give it your module, and the place exactly as the report has it. It must be **the same** `pump.ko` that was running.", line: 1 },
        { md: "The file and the line.", line: 3 },
        { md: "There it is. Nobody ever took memory for `stats`, so the pointer is still 0. The driver has to do that when it starts.", line: 6 },
      ],
      end: "The size, 0x28, is a check: if it doesn't fit your file, the script tells you that it's the wrong one.",
    },
    { kind: "scene", title: "Same crash, one more trap", scene: "oops-first" },
    {
      kind: "fix",
      title: "Three reports",
      md: "A customer sends you a log. It has three reports:\n\n```text\n[#1] pump_read+0xd/0x28\n[#2] tcp_ack+0x1f2/0x5c0\n[#3] kfree+0x6a/0x310\n```\n\nWhich one do you work on?",
      choices: [
        {
          md: "`[#3]`, because it's the newest",
          verdict: "The last victim",
          right: false,
          why: "By then, the kernel had been broken for a while. This function may have done nothing wrong.",
        },
        {
          md: "`[#1]`",
          verdict: "The cause",
          right: true,
          why: "It's the only one from a kernel that was still healthy. The others can be **results** of it. Fix it, and see if they come back.",
        },
        {
          md: "`[#2]`, because the network is more important",
          verdict: "Probably a victim",
          right: false,
          why: "It came after the first one. Thousands of computers run this code without trouble. Yours is new.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Walk me through reading a kernel oops.",
      answer:
        "I look for the **first** one, `[#1]`. Later ones can be results of it.\n\nThen the **address**. A tiny one means a null pointer plus the place of a field. The line below it says if it was a read or a write.\n\nThen the **place**: function, offset, size and module. With `faddr2line` and exactly the module that was running, that gives me the line in the source.\n\nThe **call trace** shows how it got there. Then I ask why the pointer was 0. Here, nobody had ever set it.",
      left: "how to save a crash on a device that nobody is watching, with pstore and kdump, and debugging a live kernel",
    },
  ],
};
