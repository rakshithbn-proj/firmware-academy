import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-linux-drivers-lesson-scripts.md. The 0.2 ms are about 9 bytes on a 400 kHz bus.
export const linuxInterrupts: PlayLesson = {
  slug: "linux-interrupt-handling",
  title: "The handler that fell asleep",
  minutes: 6,
  thread: { name: "touch", md: "one touch sensor, on a slow two-wire bus" },
  screens: [
    {
      kind: "context",
      where: "A tablet that runs Linux. You write the driver for the sensor behind the glass.",
      happening:
        "A finger touches the glass. The sensor raises an interrupt, and your handler reads where the finger is. At the first touch, the log fills with **BUG: scheduling while atomic**, and soon nothing moves any more. You'll follow this one sensor through the whole lesson.",
      words: [
        { term: "Interrupt handler", meaning: "a function in your driver that Linux calls at once when the sensor raises its interrupt. Whatever was running has to wait." },
        { term: "Sleep", meaning: "code that has to wait lets something else run, and goes on later." },
        { term: "I²C", meaning: "a slow bus with two wires. Reading the finger's place over it takes 0.2 ms." },
      ],
      why: "\"What may you not do in an interrupt handler?\" is a standard question for every Linux driver job.",
      watch: "who is allowed to wait.",
    },
    { kind: "scene", title: "Who may sleep", scene: "touch-sleep" },
    {
      kind: "steps",
      title: "The line that slept",
      md: "Here's your handler, and what the kernel says at the first touch.",
      code: "irqreturn_t touch_handler(int irq, void *data)\n{\n    t->when = ktime_get();\n    i2c_read(t, POSITION, &t->pos);\n    return IRQ_HANDLED;\n}\n\nBUG: scheduling while atomic: browser/412",
      steps: [
        { md: "A finger touches the glass. Linux stops the browser and calls the handler.", line: 1 },
        { md: "It notes the time. That's a quick look at a clock. Fine.", line: 3 },
        { md: "It reads the place over I²C. That takes 0.2 ms, so this function **sleeps** until the bus is done.", line: 4 },
        { md: "Here, that's forbidden. *Atomic* is the kernel's word for: you may not sleep now. *Scheduling* means: switch to something else.", line: 8 },
      ],
      end: "The kernel even names the program that was interrupted. It's innocent.",
    },
    { kind: "scene", title: "Split it in two", scene: "touch-thread" },
    {
      kind: "fix",
      title: "Who does what?",
      md: "Your driver has three jobs at every touch. Which one **must** go to the thread?",
      choices: [
        {
          md: "Note the time of the touch",
          verdict: "Fine in the handler",
          right: false,
          why: "It's a quick look at a clock, and never waits. It's even better here, because the thread may start a little later.",
        },
        {
          md: "Read the place over I²C",
          verdict: "Into the thread",
          right: true,
          why: "It waits for a slow bus, so it sleeps. A thread may do that. A handler may not.",
        },
        {
          md: "Add 1 to a counter of touches",
          verdict: "Fine in the handler",
          right: false,
          why: "That's done at once. Only things that may **wait** are forbidden in the handler.",
        },
      ],
    },
    { kind: "scene", title: "Same sensor, one more trap", scene: "touch-storm" },
    {
      kind: "steps",
      title: "The whole request",
      md: "Linux has one call for exactly this. Your own handler is gone. Linux brings a tiny one that only wakes the thread.",
      code: "devm_request_threaded_irq(dev, irq,\n    NULL,\n    touch_thread,\n    IRQF_ONESHOT,\n    \"touch\", t);",
      steps: [
        { md: "Ask for the sensor's interrupt, with a thread.", line: 1 },
        { md: "The handler. `NULL` means: none of our own, so take the tiny one from Linux.", line: 2 },
        { md: "The thread's function. It reads the place over I²C, and may sleep.", line: 3 },
        { md: "And this keeps the line **closed until the thread is done**. With `NULL` above, Linux refuses the request if you leave it out. The last line is just a name for the log, and our data.", line: 4 },
      ],
      end: "This is the usual pattern for every sensor on a slow bus.",
    },
    {
      kind: "fix",
      title: "The next touch",
      md: "With `IRQF_ONESHOT`, Linux closes the sensor's line when an interrupt comes. When does it open the line again?",
      choices: [
        {
          md: "When the handler returns",
          verdict: "Too early",
          right: false,
          why: "The thread hasn't read the sensor yet, so the sensor is still asking. The handler would start again at once, and again.",
        },
        {
          md: "When the thread has finished",
          verdict: "Yes",
          right: true,
          why: "By then the thread has read the place, and the sensor has stopped asking. The next interrupt is a new touch.",
        },
        {
          md: "When the finger leaves the glass",
          verdict: "Too late",
          right: false,
          why: "Linux knows nothing about fingers. And you'd miss it when the finger moves.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you handle an interrupt from a sensor on an I²C bus?",
      answer:
        "Reading the sensor over I²C **sleeps**, and an interrupt handler must not sleep: it runs in the middle of something else, and there's no task of its own to come back to.\n\nSo I use a **threaded interrupt**, with `devm_request_threaded_irq()`. The handler only wakes a thread. The thread is a normal task of the kernel, reads the sensor, and may sleep.\n\nI pass `IRQF_ONESHOT`, so the line stays closed until the thread is done. The sensor keeps asking until somebody has read it, and without that the handler would start again for ever.",
      left: "other ways to do work later, such as workqueues, and how to watch interrupts in `/proc/interrupts`",
    },
  ],
};
