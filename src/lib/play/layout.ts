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
      md: "Now read the same boxes as the firmware. It has the same struct, but on its **32-bit** chip an `unsigned long` is only 4 bytes. Tap a field, then the row where it starts.",
      scene: "firmware-map",
    },
    {
      kind: "scene",
      title: "One map for both",
      md: "The two maps only agree on `cmd`. Fix the struct with these three changes.",
      scene: "one-map",
    },
    {
      kind: "fix",
      title: "Pick the one you'd ship",
      md: "Your struct needs two extra lines for the gaps. A teammate suggests `packed`, which tells the compiler to leave **no gaps**. Which version would you ship?",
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
          why: "The maps match, but `addr` now starts at 4, and some chips can't read 8 bytes from there in one go. On 32-bit RISC-V, the compiler reads it one byte at a time.",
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
        { md: "`copy_to_user` copies kernel memory to an app. Here it sends the whole message, all 24 bytes.", line: 1 },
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
