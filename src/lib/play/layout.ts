import type { PlayLesson } from "./types";

// Outline approved in docs/superpowers/specs/2026-12-29-week-1-lesson-scripts.md; claims compiled with GCC 13.3.
export const memoryLayout: PlayLesson = {
  slug: "pointers-and-memory-layout",
  title: "Same message, two readers",
  minutes: 5,
  thread: { name: "message", md: "copy our image, `0x1000` bytes" },
  screens: [
    {
      kind: "context",
      where:
        "A computer with a graphics card, the **GPU**. The **driver** is the part of Linux that gives the GPU work. The **firmware** is the program running inside the GPU that does it.",
      happening:
        "The driver wants our image copied. It leaves a message in memory that both can reach: copy `0x1000` bytes, from here. The firmware reads it. You'll follow this one message through the whole lesson.",
      words: [
        { term: "Byte", meaning: "one numbered box of memory. We write what's in it as two hex digits, like `07`." },
        { term: "Struct", meaning: "a C description of a record, such as our message: which fields it has, in what order." },
        { term: "Offset", meaning: "the number of the box where a field starts, counting from 0." },
      ],
      why: "The driver and the firmware are compiled separately, for different chips. If they disagree about where a field starts, the GPU acts on the wrong number.",
      watch: "two readers looking in different boxes for the same field.",
    },
    { kind: "scene", title: "One message, two numbers", scene: "two-readers" },
    {
      kind: "scene",
      title: "The driver's map",
      md: "Start with the side that wrote the message. The driver's struct has three fields. Tap a field, or a row of boxes, to see what belongs where.",
      scene: "driver-map",
    },
    {
      kind: "scene",
      title: "The firmware's map",
      md: "Now read the same boxes as the firmware. On its **32-bit** chip, an `unsigned long` is only **4 boxes**. So `addr` needs no gap and starts right after `cmd`. Tap the row where the firmware looks for `len`.",
      scene: "firmware-map",
    },
    {
      kind: "scene",
      title: "One map for both",
      md: "The two maps only agree on `cmd`. Fix the struct, one change at a time.",
      scene: "one-map",
    },
    {
      kind: "steps",
      title: "Why not squeeze the gaps out?",
      md: "Your struct needs two extra lines for the gaps. A teammate would rather write `packed`, which tells the compiler to leave **no gaps**. Here's our message that way.",
      code: ["/* u64 addr, packed */", " 0:  07 00 00 00   cmd", " 4:  00 60 45 23   addr", " 8:  01 00 00 00   addr", "12:  00 10 00 00   len"].join("\n"),
      steps: [
        { md: "The gaps are gone. The message is 16 boxes now, not 24.", line: 1 },
        { md: "`addr` moved up to 4, straight after `cmd`. It's a `u64`, so both sides look there, and both read the **right number**.", line: 3 },
        {
          md: "But 4 isn't a multiple of 8. Some chips can't read 8 boxes from there in one go. On 32-bit RISC-V, the compiler reads them **one at a time**.",
          line: 3,
        },
      ],
      end: "packed gives the right number, but it can make every read slower.",
    },
    {
      kind: "fix",
      title: "Pick the one you'd ship",
      md: "Here are three versions of our struct. Which one would you ship?",
      choices: [
        {
          md: "Keep `unsigned long`, add `packed`",
          result: "firmware's len: 0x1",
          right: false,
          why: "The gaps are gone, but `unsigned long` still has two sizes. The driver puts `len` at 12, and the firmware looks at 8.",
        },
        {
          md: "Use `u64`, name the gaps, check the size",
          verdict: "Ship it",
          result: "firmware's len: 0x1000",
          right: true,
          why: "Both sides look in the same boxes, and `addr` starts at 8, where either chip can read it easily.",
        },
        {
          md: "Use `u64`, add `packed`",
          verdict: "Right number, slow read",
          result: "firmware's len: 0x1000",
          right: false,
          why: "The maps match, but `addr` starts at 4, so some chips read it one byte at a time.",
        },
      ],
    },
    {
      kind: "steps",
      title: "One more trap",
      md: "The pads do a second job: they stop a leak. Go back to our message with the old struct. An app asks the driver for a copy of it.",
      code: [
        "copy_to_user(app, &msg, sizeof msg);",
        " 0:  07 00 00 00   cmd",
        " 4:  81 88 FF FF   gap",
        " 8:  00 60 45 23   addr",
        "12:  01 00 00 00   addr",
        "16:  00 10 00 00   len",
        "20:  ?? ?? ?? ??   gap",
      ].join("\n"),
      steps: [
        { md: "The **kernel** is the core of Linux, and our driver runs in it. `copy_to_user` copies kernel memory to an app. Here it sends all 24 bytes of the message.", line: 1 },
        { md: "The driver filled in `cmd`, `addr` and `len` itself. The app may see those.", line: 2, type: "cmd", hex: "00000007" },
        {
          md: "It never wrote to the gap at 4. Those boxes can still hold **old data** from whatever used that memory before.",
          line: 3,
          type: "gap",
          hex: "FFFF8881",
          hot: 8,
        },
        {
          md: "This example looks like the top half of a **kernel address**. The kernel hides those, because they help an attacker. The app now has it.",
          line: 3,
        },
        { md: "In your struct these boxes are `pad`, and the driver sets `pad` to 0. The app gets zeros.", line: 3, type: "pad", hex: "00000000" },
      ],
      end: "Name every gap and set it to zero, and old data can't leave through it.",
    },
    {
      kind: "aloud",
      question: "How do you design a struct shared by a driver and firmware?",
      answer:
        "I treat it as a **message format**, because two compilers will read it. The driver may be 64-bit and the firmware 32-bit, so I use **fixed-width types** and never `long` or a raw pointer.\n\nI start 64-bit fields at multiples of 8, name all the **padding** and require it to be zero. That also stops the gaps from leaking kernel memory to an app.\n\nBoth sides build from one header, with `static_assert` on the size and the offsets. We agree the byte order too, so on the Linux side I use `__le32` and `__le64`.",
      left: "where variables live (`.data`, `.bss`, the stack), big-endian formats, and why `sizeof` on an array parameter measures a pointer",
    },
  ],
};
