import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md. The port is an STM32F4 USART with plain names: status is SR, data is DR,
// 0x20 is RXNE and 0x08 is ORE. Four priority bits, as on that chip.
export const interrupts: PlayLesson = {
  slug: "nvic-and-isrs",
  title: "The handler that never let go",
  minutes: 6,
  thread: { name: "port", md: "`status` has the bits, `data` has the byte" },
  screens: [
    {
      kind: "context",
      where: "The small controller inside a machine. It has one core and one program, and you write it.",
      happening:
        "Commands come in over a cable, byte by byte, into a **serial port**. One day there's a burst of bytes, and the machine stops reacting. The program hasn't crashed. When you look, it's always in the **same small function**. You'll follow this one port through the whole lesson.",
      words: [
        { term: "Main loop", meaning: "the program's normal work. It runs whenever no handler does." },
        { term: "Interrupt handler", meaning: "a small function that hardware starts, in the middle of the main loop. Ours fetches the byte from the port." },
        { term: "Status", meaning: "a value in the port that the handler can read. Each bit in it reports one thing." },
      ],
      why: "\"The board hangs, and the debugger is always in the same handler\" is a classic, on the job and in interviews.",
      watch: "what makes the port stop asking.",
    },
    { kind: "scene", title: "It asks until it's answered", scene: "storm-normal" },
    {
      kind: "steps",
      title: "The handler, line by line",
      md: "Here's the handler from the film, in code. A byte is waiting, so `status` is `0x20`.",
      code: "void serial_handler(void)\n{\n    u32 status = port->status;\n    if (status & 0x20) {\n        u8 byte = port->data;\n        keep(byte);\n    }\n}",
      steps: [
        { md: "First it looks: what does the port report?", line: 3, type: "stat", hex: "20" },
        { md: "`0x20 & 0x20` isn't zero, so a byte is waiting.", line: 4 },
        { md: "It reads the byte. The hardware sees that, and **clears the bit** by itself.", line: 5, type: "now", hex: "00" },
        { md: "The byte is kept for the main loop.", line: 6 },
        { md: "The handler returns. No bit is set, so the port has stopped asking, and the main loop goes on.", line: 8 },
      ],
      end: "Reading the byte is what ends the request. Not the return.",
    },
    { kind: "scene", title: "The bit nobody cleared", scene: "storm-overrun" },
    {
      kind: "fix",
      title: "Stop the storm",
      md: "You ended the storm by hand: read `status`, see `0x08`, then read `data`. Our handler does read `status`. But then it only reads `data` when `0x20` is set. What do you change?",
      choices: [
        {
          md: "When `0x08` is set, count the lost byte and return",
          verdict: "Still a storm",
          right: false,
          why: "Counting is useful, but it doesn't clear the bit. The port keeps asking, and the counter goes up a million times.",
        },
        {
          md: "Read `data` when `0x20` **or** `0x08` is set",
          verdict: "The storm ends",
          right: true,
          why: "Now every bit that can start the handler is also cleared by it. If only `0x08` was set, throw that byte away: you've already kept it.",
        },
        {
          md: "Make the handler shorter, so the main loop gets more time",
          verdict: "Still a storm",
          right: false,
          why: "However short it is, it starts again as soon as it returns. The main loop still gets no turn.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Same handler, one more trap",
      md: "Every handler has a **priority**, and on this chip a **lower number is more urgent**. The controller has a second handler, for a **power alarm**, and that one has 2. Our port should come after it, so it gets 6. The chip keeps these numbers in `NVIC->IP`, one byte for each handler. Here are three ways to write our 6.",
      code: "NVIC->IP[SERIAL] = 6;\n\nNVIC->IP[SERIAL] = 6 << 4;\n\nNVIC_SetPriority(SERIAL, 6);",
      steps: [
        { md: "The first line writes the byte `0x06` straight into the priority register.", line: 1, type: "write", hex: "06" },
        {
          md: "But this chip only has the **top four bits** of that byte, the first hex digit. The second digit doesn't exist and is always 0. So the 6 disappears.",
          line: 1,
          type: "kept",
          hex: "00",
          hot: 2,
        },
        { md: "Priority 0 is the most urgent there is. Our port can now interrupt the power alarm, and nobody sees an error.", line: 1 },
        { md: "`<< 4` moves the 6 up by four bits, into the first digit. Now it's kept.", line: 3, type: "kept", hex: "60" },
        { md: "This function comes with the chip. You give it a plain 6, and it does the `<< 4` **for you**.", line: 5, type: "kept", hex: "60" },
      ],
      end: "Straight into the register: shift it. With the function: don't.",
    },
    {
      kind: "fix",
      title: "Now the alarm",
      md: "The power alarm needs priority 2. A colleague shows you three lines. Only one stores a 2 in the first digit. Which one?",
      choices: [
        {
          md: "`NVIC->IP[ALARM] = 2;`",
          verdict: "Priority 0",
          result: "0x02, kept as 0x00",
          right: false,
          why: "The 2 is in the second digit, and this chip doesn't have that one.",
        },
        {
          md: "`NVIC_SetPriority(ALARM, 2 << 4);`",
          verdict: "Priority 0",
          result: "0x200, kept as 0x00",
          right: false,
          why: "The function shifts too, so the 2 moves twice. `0x200` doesn't fit in a byte, and only the `00` is left.",
        },
        {
          md: "`NVIC_SetPriority(ALARM, 2);`",
          verdict: "Priority 2",
          result: "0x20",
          right: true,
          why: "You give the plain number, and the function puts it in the right place.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "A board stops responding. The debugger always lands in the serial port's handler. What's going on?",
      answer:
        "That sounds like an **interrupt storm**, not a crash. A port keeps asking until its handler clears the reason. If a status bit is set that the handler doesn't clear, the handler starts again as soon as it returns, and the main loop never runs.\n\nI'd stop the program and look at the port's **status**. I'd expect an error bit, such as an overrun: a byte came in before the last one was read. The handler probably only checks for \"a byte is waiting\".\n\nThe fix is to clear **every** bit that can start the handler. On this port, that means reading the status and then the data for errors too. I'd also count the errors, to see how often it happens.",
      left: "the three switches that let an interrupt through, the table of handlers, a complete receive buffer, and handlers that interrupt each other",
    },
  ],
};
