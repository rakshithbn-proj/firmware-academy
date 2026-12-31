import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-system-design-lesson-scripts.md. Currents are the written lesson's, computed in battery-model.ts.
export const lowPower: PlayLesson = {
  slug: "low-power-design",
  title: "The sensor that died after four weeks",
  minutes: 7,
  thread: { name: "battery", md: "220 mAh, for two years" },
  screens: [
    {
      kind: "context",
      where: "A window sensor, as small as a coin. It checks again and again whether the window is open, and runs on one small battery.",
      happening:
        "On paper the battery lasts **two years**. The first customers write after **four weeks**: it's empty. The program does exactly what it should. You'll follow this one battery through the whole lesson.",
      words: [
        { term: "220 mAh", meaning: "what's in the battery. Enough for 1 mA during 220 hours." },
        { term: "µA", meaning: "a thousandth of a mA. For two years, it may only use about 12 µA." },
        { term: "Sleep", meaning: "the chip switches most of itself off until something wakes it up." },
      ],
      why: "\"How do you make it last two years?\" is asked for everything that has a battery.",
      watch: "the time when it does nothing.",
    },
    { kind: "scene", title: "One second", scene: "battery-second" },
    {
      kind: "scene",
      title: "How often does it wake up?",
      md: "Each time it's awake for 5 ms. The goal is **730 days**, two years.",
      scene: "battery-often",
    },
    { kind: "scene", title: "How deep?", scene: "battery-deep" },
    {
      kind: "fix",
      title: "Which sleep?",
      md: "The sensor wakes up every 2 seconds. It counts how often the window was opened, and keeps that number in its **normal memory**. Which sleep do you take?",
      choices: [
        {
          md: "The light one, it's the easiest",
          verdict: "Empty after 9 days",
          right: false,
          why: "About 1000 µA all the time. You have 12.",
        },
        {
          md: "The deepest one, it uses the least",
          verdict: "The count is lost",
          right: false,
          why: "It would start from the beginning every 2 seconds, and forget the number. And starting up costs power too.",
        },
        {
          md: "The middle one",
          verdict: "2 µA, and it remembers",
          right: true,
          why: "It fits the budget, and goes on where it stopped. The deepest one is right for things that sleep for **hours**.",
        },
      ],
    },
    { kind: "scene", title: "Same battery, one more trap", scene: "battery-resistor" },
    {
      kind: "fix",
      title: "Where do you look first?",
      md: "The next version of the sensor is ready. How do you make sure that it doesn't happen again?",
      choices: [
        {
          md: "Make the code faster, 3 ms awake instead of 5",
          verdict: "Saves 4 of 342",
          right: false,
          why: "The awake time isn't the problem. With this resistor, the battery is empty after four weeks all the same.",
        },
        {
          md: "Measure the finished board while it's **asleep**",
          verdict: "330 too much, at once",
          right: true,
          why: "The chip's data sheet only knows the chip. The board has resistors, lights and other chips. So you measure this after **every change**.",
        },
        {
          md: "Take a battery twice as big",
          verdict: "Eight weeks, not four",
          right: false,
          why: "And the sensor gets bigger and more expensive. The waste is still there.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you make a device last two years on a small battery?",
      answer:
        "I start with the **budget**: 220 mAh for two years is about 12 µA on average. So it has to sleep nearly all the time.\n\nThe average has two parts: how often it's awake, and what it uses **asleep**. I wake it up as rarely as possible, do the work quickly, and sleep again.\n\nI choose the deepest sleep that still remembers what I need, and wakes up in time.\n\nThen I **measure** the finished board, asleep and over a whole round. Most of the waste isn't in the chip: it's on the board, like the resistor on a pin that's held low.",
      left: "all the sleep modes and what wakes them, sleeping under an RTOS, and the tools for measuring",
    },
  ],
};
