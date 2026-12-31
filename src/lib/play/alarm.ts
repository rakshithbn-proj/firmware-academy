import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-3-lesson-scripts.md. Entry: 12 cycles on a Cortex-M4, 0.07 µs at 168 MHz (from the written
// lesson). The logger's and handlers' times are made up. irq_off/irq_on stand for __disable_irq/__enable_irq.
export const latency: PlayLesson = {
  slug: "interrupt-latency",
  title: "The alarm that had to wait",
  minutes: 5,
  thread: { name: "alarm", md: "must be answered within 10 µs" },
  screens: [
    {
      kind: "context",
      where: "The small controller that looks after a graphics card's power. It has one core, and you write its program.",
      happening:
        "When too much current flows, a wire goes high: the **power alarm**. Your code must switch the power off within **10 µs** (millionths of a second), or the card burns. It works in every test. Then a card burns. You'll follow this one alarm through the whole lesson.",
      words: [
        { term: "Interrupt handler", meaning: "a small function that hardware starts, in the middle of other code. The alarm has one: it switches the power off." },
        { term: "Latency", meaning: "the time from the alarm until its handler starts." },
        { term: "Interrupts off", meaning: "code can ask the processor to hold all handlers back for a moment." },
      ],
      why: "Motors, brakes and power supplies all have a limit like this. The question is never how fast it usually is. It's **how slow it can get**.",
      watch: "what else is running when the alarm rings.",
    },
    { kind: "scene", title: "Fast, and then not", scene: "alarm-masked" },
    {
      kind: "scene",
      title: "Move the alarm",
      md: "The logger has interrupts off from 5 to 25 µs. The alarm can ring at any moment. Drag it slowly from left to right, and watch the wait.",
      scene: "alarm-slider",
    },
    {
      kind: "fix",
      title: "Promise a number",
      md: "The people who build the card ask you: what's the **longest** time the alarm can wait? The logger keeps interrupts off for 20 µs. What do you write down?",
      choices: [
        {
          md: "0.07 µs",
          verdict: "That's the shortest",
          right: false,
          why: "That's how long it takes when interrupts are on. You measured it on a quiet day.",
        },
        {
          md: "About 10 µs, the middle",
          verdict: "That's an average",
          right: false,
          why: "Some alarms wait longer than the average. One of them burns the card.",
        },
        {
          md: "20.07 µs",
          verdict: "Right, and it's too long",
          right: true,
          why: "The worst alarm rings just after interrupts go off. It waits all 20 µs, plus the 0.07 µs it always takes. The limit is 10.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Copy, open, then work",
      md: "Here's the logger as it was. `latest` is the newest measurement, and another handler updates it.\n\n```c\nirq_off();\nwrite_log(&latest);  /* 20 us */\nirq_on();\n```\n\nAnd here's a **better order**:",
      code: "irq_off();\nstruct sample s = latest;\nirq_on();\n\nwrite_log(&s);",
      steps: [
        { md: "Interrupts go off, for a good reason. If a handler changed `latest` while we read it, we'd get half old and half new values.", line: 1 },
        { md: "But only this line needs that protection. Copying takes about 0.5 µs.", line: 2 },
        { md: "Interrupts are on again, after 0.5 µs instead of 20.", line: 3 },
        { md: "The slow part works on our own copy, so nobody can spoil it. If the alarm rings now, its handler starts at once.", line: 5 },
      ],
      end: "Keep interrupts off for the copy, not for the work.",
    },
    { kind: "scene", title: "Same alarm, one more trap", scene: "alarm-equal" },
    {
      kind: "fix",
      title: "A new neighbour",
      md: "The alarm has priority 2 now, and the fan has 5. A colleague adds a **radio** handler that runs for 40 µs. Which priority can it have, so that the alarm never waits for it?",
      choices: [
        {
          md: "1, because the radio matters a lot",
          verdict: "The alarm waits",
          right: false,
          why: "A lower number is more urgent. The radio would go before the alarm, and the alarm would wait up to 40 µs.",
        },
        {
          md: "2, the same as the alarm",
          verdict: "The alarm waits",
          right: false,
          why: "Equals don't interrupt each other. If the radio's handler has just started, the alarm waits until it's done.",
        },
        {
          md: "3",
          verdict: "The alarm goes first",
          right: true,
          why: "The alarm's 2 is more urgent than 3, so it can interrupt the radio's handler at any time. The tightest limit gets the most urgent number.",
        },
      ],
    },
    {
      kind: "steps",
      title: "Add it up",
      md: "Now you can promise a number again. It's a sum of everything that can hold the alarm back.",
      code: "always, to start      0.07 us\ninterrupts off        0.50 us\nhandlers before it    0.00 us\n-----------------------------\nworst case            0.57 us",
      steps: [
        { md: "The processor saves its work and starts the handler. That takes 12 cycles, every time.", line: 1 },
        { md: "The **longest** time that any code keeps interrupts off. In our program that's now the logger's copy.", line: 2 },
        { md: "Every handler that is equal or more urgent counts here, with its full time. The alarm is the most urgent, and nobody is equal.", line: 3 },
        { md: "0.57 µs at worst, and the limit is 10.", line: 5 },
        {
          md: "Then check it on the real board. The handler's first line sets a pin of the chip high, a wire that a measuring device can watch. You measure the time from the alarm to the pin, thousands of times. The **longest** one counts.",
          line: 5,
        },
      ],
      end: "Worst case = start + longest time off + every handler that goes first.",
    },
    {
      kind: "aloud",
      question: "How do you find the worst-case latency of an interrupt?",
      answer:
        "I add up everything that can hold it back. First, the time the processor always needs to start a handler: 12 cycles on a Cortex-M4 (a controller like ours). Second, the **longest** time that any code keeps interrupts off. Third, the full time of every handler with an equal or more urgent **priority**.\n\nTo make it shorter, I keep interrupts off only while I copy shared data, and do the slow work afterwards. The interrupt with the tightest limit gets the most urgent priority.\n\nThen I measure it on the board. The handler sets a pin as its first action, and I record thousands of events while the system is busy. I look at the longest one, not the average.",
      left: "how the processor starts handlers faster, slow memory, turning off only some interrupts, and measuring with a timer",
    },
  ],
};
