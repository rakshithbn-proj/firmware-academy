import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md. The register is invented; its values are computed in heat-model.ts.
export const bitManipulation: PlayLesson = {
  slug: "bit-manipulation",
  title: "The heater that went cold",
  minutes: 7,
  thread: { name: "CTRL", md: "one register for the whole heater" },
  screens: [
    {
      kind: "context",
      where: "An electric heater with a small chip. One register, `CTRL`, switches everything: the heater, a lamp, and the level from 0 to 7.",
      happening:
        "Somebody wants to switch on the **lamp** and writes one line: `CTRL = 0x02;`. The lamp goes on. And the heater goes **off**. You'll follow this one register through the whole lesson.",
      words: [
        { term: "Register", meaning: "a place in the chip. What you write there switches the hardware." },
        { term: "Bit", meaning: "one switch in it, 0 or 1. They're counted from the right, from 0." },
        { term: "0x31", meaning: "hex. Each digit stands for four bits: 3 is 0011, 1 is 0001." },
      ],
      why: "Firmware does this all day, and every interview has a bit question.",
      watch: "the bits you didn't mean to change.",
    },
    { kind: "scene", title: "Eight bits", scene: "heat-bits" },
    {
      kind: "scene",
      title: "One bit",
      md: "`CTRL` is `0x31`. Four things you can do with one bit. `1u << n` is a 1 at bit n, and 0 everywhere else. (`u`: a number that's never negative.)",
      scene: "heat-one",
    },
    {
      kind: "steps",
      title: "Three bits together",
      md: "The **level** is in bits 4 to 6. A group of bits like this is called a **field**. It should go from 3 to 5. `0x7` is three ones, as wide as the field.",
      code: "v = CTRL;           // 0011 0001\nv &= ~(0x7u << 4);  // 0000 0001\nv |= 5u << 4;       // 0101 0001\nCTRL = v;",
      steps: [
        { md: "Read the register once: `0x31`.", line: 1 },
        { md: "**Clear** the field. `0x7u << 4` moves the three ones to bits 4 to 6: `0111 0000`. And `~` turns it around: `1000 1111`. So `&` keeps everything but the level. That's only in the copy `v`, the heater doesn't notice it.", line: 2 },
        { md: "**Put in** the 5, moved to bit 4. Now it's `0x51`.", line: 3 },
        { md: "Write it back once. The heater never saw the level 0 in between.", line: 4 },
      ],
      end: "Read, clear, put in, write.",
    },
    {
      kind: "fix",
      title: "One line is missing",
      md: "Somebody leaves out the clearing. The level is 3 (`011`), and they write `CTRL |= 4u << 4;`. 4 is `100`. Which level does the heater have now?",
      choices: [
        {
          md: "4, as they wanted",
          verdict: "The old bits are still there",
          right: false,
          why: "`|` only switches bits **on**. The two ones of the 3 stay.",
        },
        {
          md: "7, the highest",
          verdict: "011 | 100 = 111",
          right: true,
          why: "Old and new get mixed. From level 0 it would have worked, so the test in the morning found nothing. That's why you always **clear first**.",
        },
        {
          md: "3, nothing changes",
          verdict: "One bit was added",
          right: false,
          why: "Bit 6 was 0 and is 1 now. So something does change.",
        },
      ],
    },
    { kind: "scene", title: "Same heater, one more trap", scene: "heat-between" },
    {
      kind: "fix",
      title: "How do you prevent it?",
      md: "An interrupt came between reading and writing. How do you make sure that its change isn't lost?",
      choices: [
        {
          md: "Make `CTRL` `volatile`, so that each access really happens",
          verdict: "Still three steps",
          right: false,
          why: "It has to be that anyway. But then it's three real steps, and the interrupt can still come in between.",
        },
        {
          md: "Write the lamp bit twice",
          verdict: "The heater stays on",
          right: false,
          why: "The first time has already switched the hot heater on again. The second time reads `0x33`, and leaves it on.",
        },
        {
          md: "Switch interrupts off for these three steps",
          verdict: "Nothing gets in between",
          right: true,
          why: "It's only for a moment. Many chips have something better: a **set register**. You write `0x02` there, and the hardware switches on only this bit, in a single step.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you change one field of a register and leave the rest alone?",
      answer:
        "I **read** the register, **clear** the bits of the field with `&` and `~`, **put in** the new value with `|`, and **write** it back once.\n\nIf I leave out the clearing, old and new bits get mixed. If I write with a plain `=`, I wipe out everything else.\n\nThese are several steps. If an interrupt changes the same register in between, its change is lost. So I switch interrupts off for that moment, or I use the chip's **set and clear registers**, where one write is enough.",
      left: "flags that you clear by writing a 1, tricks with single bits, why it's `1u` and not `1`, and why C's bit-fields don't belong in registers",
    },
  ],
};
