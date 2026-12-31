import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-4-lesson-scripts.md. A Cortex-M4 whose memory map has nothing at address 0. The bits of CFSR are
// PRECISERR (0x0200), IMPRECISERR (0x0400) and BFARVALID (0x8000).
export const hardfault: PlayLesson = {
  slug: "hardfault-analysis",
  title: "The crash that left a note",
  minutes: 6,
  thread: { name: "note", md: "what the core wrote down when it crashed" },
  screens: [
    {
      kind: "context",
      where: "A weather station on a mountain, with a small Arm chip in it. Nobody can go there before spring.",
      happening:
        "One morning it **stops sending**. The program has crashed. But at that moment, the chip's core wrote down a few numbers: what went wrong, and where. We'll call them the **note**. You'll follow this one crash through the whole lesson.",
      words: [
        { term: "Fault", meaning: "the core is told to do something it can't do. It stops the program and starts a special handler. Arm calls it a **HardFault**." },
        { term: "Pointer", meaning: "a variable that holds an address: where in memory something is." },
        { term: "Core", meaning: "the part of the chip that runs your program." },
      ],
      why: "\"The device hangs with a HardFault. What do you do?\" is a standard question, and a normal week in firmware.",
      watch: "how three numbers lead to one line of code.",
    },
    { kind: "scene", title: "The address that wasn't there", scene: "note-pointer" },
    {
      kind: "steps",
      title: "Read the note",
      md: "Next time, the station sends its note. These are the three numbers that matter:",
      code: "CFSR  0x00008200   what kind\nBFAR  0x0000000C   which address\nPC    0x080031C4   which instruction",
      steps: [
        { md: "In CFSR, each bit is a reason. The bit `0x0200` says: a read or a write failed, and the PC below is **exactly** the instruction that did it.", line: 1, type: "bit", hex: "0200" },
        { md: "The bit `0x8000` says: the address in the next line is valid. The two bits together make `0x8200`.", line: 1, type: "bit", hex: "8000" },
        { md: "This is the address that didn't work. It's tiny. On this chip, variables start at `0x20000000`.", line: 2, type: "addr", hex: "0000000C" },
        { md: "And this instruction asked for it. **PC** means program counter: where in the program the core was.", line: 3, type: "PC", hex: "080031C4" },
      ],
      end: "What, which address, and where in the code. That's most of a diagnosis.",
    },
    {
      kind: "fix",
      title: "What was in the pointer?",
      md: "The program read `config->rate`, and `rate` is `0x0C` bytes from the start. The note says address `0x0000000C`. What was in `config`?",
      choices: [
        {
          md: "`0x20000400`, as always",
          verdict: "That's the good day",
          right: false,
          why: "Then the core would have read `0x2000040C`, and that works.",
        },
        {
          md: "`0x00000000`",
          verdict: "Yes, 0",
          right: true,
          why: "`0 + 0x0C` is `0x0C`. A tiny address in the note nearly always means a pointer that was **0**, called a **null pointer**. The address even tells you which field.",
        },
        {
          md: "`0x0000000C`",
          verdict: "Added twice",
          right: false,
          why: "That's the sum. With `0x0C` in the pointer, the core would have read `0x18`.",
        },
      ],
    },
    {
      kind: "steps",
      title: "From the number to the line",
      md: "Now the PC. A small tool on your computer knows which line each instruction came from.",
      code: "$ addr2line -f -e station.elf 0x080031C4\nsensor_poll\nsensor.c:142\n\n/* sensor.c, line 142 */\nrate = config->rate;",
      steps: [
        { md: "It needs `station.elf`: the file your compiler made for **exactly this version** of the program.", line: 1 },
        { md: "The function.", line: 2 },
        { md: "And the line.", line: 3 },
        { md: "There's our read. The sensor didn't answer that morning, so `config` was never filled in, and nobody checked.", line: 6 },
      ],
      end: "The fix: no answer, no read, and report the sensor. And keep the ELF file of every version you ship.",
    },
    {
      kind: "steps",
      title: "Save the note, then restart",
      md: "How did the note get off the mountain? With your own fault handler, in place of the endless loop. `f` points to what the core saved, and `frame_t` is just its layout.",
      code: "void on_fault(const frame_t *f)\n{\n    note.magic = 0xC0DE;\n    note.pc    = f->pc;\n    note.cfsr  = SCB->CFSR;\n    note.bfar  = SCB->BFAR;\n    NVIC_SystemReset();\n}",
      steps: [
        { md: "`note` is our own copy, in a piece of memory that a restart doesn't clear. The magic number says: there's a note in here.", line: 3, type: "magic", hex: "C0DE" },
        { md: "The PC comes from the values that the core saved by itself.", line: 4, type: "pc", hex: "080031C4" },
        { md: "The kind and the address are read from the chip. `SCB` is where it keeps them.", line: 5, type: "cfsr", hex: "00008200" },
        { md: "That's the whole note.", line: 6, type: "bfar", hex: "0000000C" },
        { md: "Then it restarts, and the station works again. The new start finds the magic number, **sends the note**, and clears it.", line: 7 },
      ],
      end: "No prints and nothing fancy in this handler. The program is already broken.",
    },
    { kind: "scene", title: "Same station, one more trap", scene: "note-late" },
    {
      kind: "fix",
      title: "Read the second note",
      md: "The new note says CFSR `0x00000400`, and the PC leads to `led_on()`. Where do you look first?",
      choices: [
        {
          md: "Inside `led_on()`",
          verdict: "Innocent",
          right: false,
          why: "The core had just got there when the bad write failed. `0x0400` tells you not to trust the PC.",
        },
        {
          md: "At the writes just before `led_on()`",
          verdict: "There it is",
          right: true,
          why: "One of them was still on its way. If there are many, **turn the write buffer off** for a test (on a Cortex-M4, the bit is called `DISDEFWBUF`). Then the PC is exact again.",
        },
        {
          md: "At the address in BFAR",
          verdict: "No address",
          right: false,
          why: "The bit `0x8000` isn't set this time, so BFAR says nothing. Whatever is in there is old.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "A device in the field crashed with a HardFault. How do you find the cause?",
      answer:
        "The core leaves evidence. My fault handler saves it in memory that survives a restart, restarts the device, and sends it at the next start.\n\n**CFSR** says what kind of fault. **BFAR** says which address, if its valid bit is set. The **saved PC** says which instruction. With the ELF file of the same version, `addr2line` turns that into a line.\n\nA tiny address such as `0x0000000C` means a null pointer. (Some chips have memory at address 0. There, such a read may not fault at all.) If CFSR says **imprecise**, the fault came late, from a buffered write, so I look at the writes before the PC.",
      left: "the other bits of CFSR, and which of the two stacks holds the saved values",
    },
  ],
};
