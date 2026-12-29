import type { PlayLesson } from "./types";

// Screen order from docs/superpowers/specs/2026-12-29-week-1-lesson-scripts.md ("Reworked outlines"). Loops compiled with
// GCC 13.3 at -O2 for RV32 and x86-64. `u32 *volatile` doesn't hang there, so its choice differs from the first script.
export const volatileMmio: PlayLesson = {
  slug: "volatile-and-mmio",
  title: "The engine that was always busy",
  minutes: 5,
  thread: { name: "engine", md: "status `0x00000001` means busy" },
  screens: [
    {
      kind: "context",
      where:
        "Inside the graphics card, the **GPU**. You're the **firmware**: the program running on a small controller in there.",
      happening:
        "The GPU has a **copy engine**, hardware that only moves data. It's moving our image now, and it does one copy at a time. A second image is waiting, so you need to know when the engine is **free**. You'll follow this one engine through the whole lesson.",
      words: [
        { term: "Register", meaning: "a small slot where hardware shows its state. Code reads it like memory. Our engine has one called `status`." },
        { term: "Busy bit", meaning: "the lowest bit of `status`. In hex, `0x00000001` means busy and `0x00000000` means idle." },
        { term: "Compiler", meaning: "turns your C into the instructions a chip runs, and rewrites it to be faster." },
      ],
      why: "Firmware and drivers **wait for hardware** all day. Done wrong, the wait never ends and the GPU freezes.",
      watch: "how often you look at the engine, and how often the compiled code does.",
    },
    {
      kind: "scene",
      title: "Tap to look",
      md: "You're the firmware, and our engine is moving the first image. Its light is **covered**. Each tap takes one look, a moment later. Keep looking until the engine is free.",
      scene: "tap-to-look",
    },
    {
      kind: "steps",
      title: "Why it stopped looking",
      md: "The compiled code looked at our engine once. Line 1 is the C you wrote. Below it is what the compiler made for the GPU's controller, a processor of the **RISC-V** type.",
      code: "while (*status & BUSY) { }\n\n       lw   a5,0(a0)\n       andi a5,a5,1\n       beq  a5,zero,done\nstuck: j    stuck\ndone:  ret",
      steps: [
        {
          md: "`status` is an address that leads to our engine's register. Reaching hardware through an address, as if it were memory, is called **MMIO**. `BUSY` is 1, the busy bit.",
          line: 1,
        },
        {
          md: "`lw` reads the register into `a5`, a slot inside the controller. This is the **one look**. `a5` is the note.",
          line: 3,
          type: "a5",
          hex: "00000001",
        },
        {
          md: "`beq` jumps to `done` if the busy bit is 0. (`andi`, the line above, keeps only that bit.) It's 1, so the code carries on.",
          line: 5,
          type: "a5",
          hex: "00000001",
        },
        {
          md: "`j stuck` jumps to itself, **forever**. There's no `lw` in this loop, so `a5` keeps its old value.",
          line: 6,
          type: "a5",
          hex: "00000001",
        },
        {
          md: "Then our engine finishes, and the real register changes to 0. Only `lw` could see that, and the code never goes back to it.",
          line: 3,
          type: "real",
          hex: "00000000",
        },
      ],
      end: "The compiler saw nothing in the loop that changes the status, so it saw no reason to read it twice.",
    },
    {
      kind: "fix",
      title: "Make it look every time",
      md: "The compiler doesn't know that our engine changes its own register. **volatile** tells it: something outside this code can change this, so do every read and write I wrote.\n\nWhich line says that about the **register**?",
      choices: [
        {
          md: "`u32 *volatile status;`",
          verdict: "Works by luck",
          right: false,
          why: "After the star, it's the **pointer** that is volatile. The code fetches the pointer again each time, so it happens to look again too. Copy it to a plain `u32 *` first, and the loop is stuck again.",
        },
        {
          md: "`volatile u32 *status;`",
          verdict: "Looks every time",
          right: true,
          why: "`status` now points at a **volatile** `u32`: our engine's register. The `lw` moves inside the loop, so the code sees the engine finish.",
        },
        {
          md: "`volatile u32 note = *status;` then loop on `note`",
          verdict: "Hangs",
          right: false,
          why: "Now the **note** is volatile. The code looks at our engine once, then reads its own note again and again.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Same engine, one more trap",
      md: "The firmware can see our engine finish now. **Change seats:** you're the **Linux driver**, on the computer's main processor, waiting for the same engine. You reach the GPU over **PCIe**, the link between a computer and its cards.",
      code: "while (readl(status) & BUSY)\n    cpu_relax();  /* tiny pause */",
      steps: [
        {
          md: "**`readl()`** is how the kernel reads a register. It looks every time, like `volatile`, and also keeps reads and writes in the order drivers need. Our engine is busy.",
          line: 1,
          type: "u32",
          hex: "00000001",
        },
        {
          md: "Then the GPU **drops off the link**. Nobody answers, but `readl()` must still return something. For a PCIe device that's gone, that's commonly **all ones**.",
          line: 1,
          type: "u32",
          hex: "FFFFFFFF",
          hot: 8,
        },
        {
          md: "The loop checks the busy bit. Every bit is 1, so the busy bit is 1 as well.",
          line: 1,
          type: "& 1",
          hex: "00000001",
        },
        {
          md: "So it pauses, looks again and gets the same answer. The engine is gone, and the driver waits **forever**.",
          line: 2,
          type: "u32",
          hex: "FFFFFFFF",
          hot: 8,
        },
      ],
      end: "This loop does look every time. It still needs a way to give up.",
    },
    {
      kind: "fix",
      title: "Pick the loop you'd ship",
      md: "The driver needs a way to give up on our engine. The kernel's `readl_poll_timeout()` reads a register into `val` until a test passes or **time runs out**. Which would you ship?",
      choices: [
        {
          md: "`while (readl(status) & BUSY) cpu_relax();`",
          verdict: "Hangs",
          right: false,
          why: "It looks every time, and a GPU that's gone gives it the same answer every time.",
        },
        {
          md: "The same loop, but stop at `0xFFFFFFFF`",
          verdict: "Can still hang",
          right: false,
          why: "It notices a GPU that's gone. But if the GPU is there and our engine is **stuck**, the busy bit stays 1 and the wait never ends.",
        },
        {
          md: "`readl_poll_timeout(status, val, !(val & BUSY), 10, 100000)` then check `val` for `0xFFFFFFFF`",
          verdict: "Gives up in time",
          right: true,
          why: "It looks about every 10 µs (microseconds) and gives up after about 100 ms with the error `-ETIMEDOUT`. Then `val` tells you why: all ones usually means the GPU is **gone**, anything else that the engine is slow or stuck.",
        },
      ],
    },
    { kind: "scene", title: "Resetting the engine", scene: "short-reset" },
    {
      kind: "aloud",
      question: "What does volatile do, and why do kernel drivers use readl() instead?",
      answer:
        "`volatile` makes the compiler do every read and write I wrote, so a loop that waits on a **busy bit** really looks at the register each time. It doesn't keep other memory accesses in order around it, so it isn't a **barrier**.\n\nIn bare-metal firmware I use it for registers. In the Linux kernel I use `readl()` and `writel()`, because they add the **ordering** drivers need.\n\nI never wait without a **timeout**, since a PCIe device that's gone usually reads as all ones. And PCIe writes are **posted**: before a delay that depends on a write, I read back a register that still answers during the reset.",
      left: "register structs, `volatile` with interrupts, and registers that clear when you read them",
    },
  ],
};
