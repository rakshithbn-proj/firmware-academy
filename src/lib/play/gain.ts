import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-4-lesson-scripts.md. `buf` starts at 0x20000100, `gain` is at 0x20000110, and the stack ends
// right above it. A normal stack grows down.
export const memoryCorruption: PlayLesson = {
  slug: "memory-corruption-debugging",
  title: "The number nobody changed",
  minutes: 6,
  thread: { name: "gain", md: "4 bytes at `0x20000110`, always 4" },
  screens: [
    {
      kind: "context",
      where: "The small controller inside an electric drill. One program, no operating system, and you write it.",
      happening:
        "One number, `gain`, says how much power the motor gets. It's **4**, and it stays 4. But on some days the motor stops, and `gain` is **0**. No line in the program sets it to 0. You'll follow this one number through the whole lesson.",
      words: [
        { term: "Address", meaning: "the place of a value in memory. Every variable has one." },
        { term: "Buffer", meaning: "a piece of memory where a message is stored when it arrives." },
        { term: "Debugger", meaning: "a tool that can stop the program and look at its memory." },
      ],
      why: "\"A variable changes at random. How do you find out what writes it?\" is asked at every firmware company.",
      watch: "what lives next to `gain` in memory.",
    },
    { kind: "scene", title: "Nobody writes it", scene: "gain-search" },
    {
      kind: "steps",
      title: "Catch it in the act",
      md: "Connect the debugger, `gdb`, and let it watch the address of `gain`.",
      code: "(gdb) watch -l gain\n(gdb) continue\n\nOld value = 4\nNew value = 0\n\n(gdb) backtrace\n#0  memcpy ()\n#1  on_message (msg) at uart.c:13\n#2  main () at main.c:34",
      steps: [
        { md: "This is a **watchpoint**: stop as soon as anything writes to this address. The chip itself checks that, so the program still runs at full speed.", line: 1 },
        { md: "Let it run, and wait for a bad day.", line: 2 },
        { md: "Got it. The program has stopped at the very write that turned 4 into 0.", line: 5, type: "gain", hex: "00000000" },
        { md: "`backtrace` lists which function called which, the newest first.", line: 7 },
        { md: "So who wrote? `memcpy`, a library function that copies bytes. It does what it's told. So who called it?", line: 8 },
        { md: "`on_message`, in the file `uart.c`, line 13. It stores a message that has arrived. It never mentions `gain`.", line: 9 },
      ],
      end: "You watch the address, not the name. Then the writer gives itself away.",
    },
    { kind: "scene", title: "The neighbour", scene: "gain-neighbour" },
    {
      kind: "fix",
      title: "Keep gain safe",
      md: "A message can say any length up to `0xFF`. `buf` has `0x10` bytes. Which change keeps `gain` safe?",
      choices: [
        {
          md: "Make `buf` `0x20` bytes long",
          verdict: "Only for now",
          right: false,
          why: "This message would fit. But the next one may say `0x24`, and then the copy runs into `gain` again.",
        },
        {
          md: "Throw away every message that says more than `0x10`",
          verdict: "Safe",
          right: true,
          why: "Now the length is checked **before** the copy, whatever the message says. Count the messages you throw away, so that somebody notices.",
        },
        {
          md: "Put another variable between `buf` and `gain`",
          verdict: "A new victim",
          right: false,
          why: "Now that variable gets overwritten, and a longer message still reaches `gain`. The bug is only harder to find.",
        },
      ],
    },
    { kind: "scene", title: "Same gain, one more trap", scene: "gain-stack" },
    {
      kind: "scene",
      title: "Paint the stack",
      md: "How full does the stack get? Before the program starts, fill it with a pattern, `C5C5C5C5`. Call deeper and deeper, then let them all return, and see **what's left of the paint**.",
      scene: "gain-paint",
    },
    {
      kind: "fix",
      title: "No paint left",
      md: "You let the drill work hard for an hour. `gain` is still 4, but **0 words** of paint are left. What do you do?",
      choices: [
        {
          md: "Nothing. `gain` is 4, so all is well",
          verdict: "Too close",
          right: false,
          why: "The stack was used to its very last word. You've seen what one more call does.",
        },
        {
          md: "Make the stack bigger, and measure again",
          verdict: "Room to spare",
          right: true,
          why: "Keep some paint, often a quarter of the stack. Many chips can also **guard** the end of the stack: a write there stops the program at once, and `gain` stays 4.",
        },
        {
          md: "Check the length of the messages again",
          verdict: "The other side",
          right: false,
          why: "That check protects `gain` from `buf`. The stack comes from the other side.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "A global variable changes at random. How do you find out why?",
      answer:
        "Something writes to its address without using its name. So I set a **hardware watchpoint** on the address. The program stops at the write, and the backtrace names the writer.\n\nThen I look at what lives next to it in memory. Often it's a **buffer overrun** in the neighbour, because nobody checked a length. The fix is to check the length before the copy.\n\nIf the line that wrote is correct, I suspect a **stack overflow**. I paint the stack with a pattern and measure how much is never used. Then I give it more room, and a guard at the end.",
      left: "how to find these bugs on your PC with AddressSanitizer, and writes to memory that was already freed",
    },
  ],
};
