import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-safety-lesson-scripts.md. The table is the written lesson's example, computed in brake-model.ts.
export const safetyAnalysis: PlayLesson = {
  slug: "safety-analysis",
  title: "The brake that braked by itself",
  minutes: 7,
  thread: { name: "brake", md: "must never brake by itself" },
  screens: [
    {
      kind: "context",
      where: "A car with an electric brake. A small computer reads the pedal and tells a motor how hard to brake.",
      happening:
        "In a test car, the brake **braked by itself**, on the motorway. One part had failed. You have to show that this can hardly ever happen again. You'll follow this one brake through the whole lesson.",
      words: [
        { term: "Hazard", meaning: "what must not happen. Here: braking without the pedal." },
        { term: "Driver chip", meaning: "the switch between the computer and the motor. It lets the current through." },
        { term: "Watchdog", meaning: "a second chip that watches the computer and stops it if it goes wrong." },
      ],
      why: "\"What's the difference between FMEA and a fault tree?\" is asked in every interview for cars and planes.",
      watch: "which failures are enough by themselves.",
    },
    { kind: "scene", title: "From two sides", scene: "brake-sides" },
    {
      kind: "scene",
      title: "What is enough?",
      md: "Break something, and see whether the car brakes by itself.",
      scene: "brake-enough",
    },
    {
      kind: "steps",
      title: "What slips through?",
      md: "With numbers, your **FMEA** becomes this table. Each part has some check that watches it, but no check catches everything. Failures in a **billion hours**:",
      code: "part         dangerous  missed\nmemory              75     0.8\ncomputer           120     1.2\nsensor              24     2.4\ndriver chip         42    16.8",
      steps: [
        { md: "*Dangerous*: failures that could make the car brake. *Missed*: those that nobody catches. Of the memory's 75, nearly all are caught.", line: 2 },
        { md: "The computer fails most often. But the watchdog catches 99 of 100.", line: 3 },
        { md: "The sensor is watched less well: 1 in 10 slips through.", line: 4 },
        { md: "The driver chip fails less often than the computer. But **4 in 10** slip through.", line: 5 },
      ],
      end: "21 slip through in all. 17 of them come from the driver chip.",
    },
    {
      kind: "fix",
      title: "Where do you begin?",
      md: "You can improve one part this month. Which one?",
      choices: [
        {
          md: "The computer: it fails most often",
          verdict: "Saves 1 of 21",
          right: false,
          why: "It fails often, but nearly all of that is caught. What counts is what **slips through**.",
        },
        {
          md: "The driver chip: a second switch that can cut the current",
          verdict: "Saves over 16 of 21",
          right: true,
          why: "It was the biggest number, and the one part that was **enough by itself**. After that, the sensor comes next.",
        },
        {
          md: "The watchdog: add a second one",
          verdict: "Doesn't help here",
          right: false,
          why: "The watchdog watches the computer. When the driver chip is stuck, a second one can't do anything either.",
        },
      ],
    },
    { kind: "scene", title: "Same brake, one more trap", scene: "brake-twice" },
    {
      kind: "fix",
      title: "A real second opinion",
      md: "You want a second calculation that notices when the first one is wrong. Which one do you choose?",
      choices: [
        {
          md: "A third calculation on the same core",
          verdict: "Three times the same mistake",
          right: false,
          why: "If the core is broken, all three are wrong together, and all three agree.",
        },
        {
          md: "Compare the two twice as often",
          verdict: "Equal is still equal",
          right: false,
          why: "Two wrong numbers that are the same stay the same, however often you look.",
        },
        {
          md: "A second chip with its own clock, power and sensor",
          verdict: "Little in common",
          right: true,
          why: "Now it takes two failures at once. Whatever they still **share** goes on a list, and you check each item. The program, for example, is best written by somebody else.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do FMEA and a fault tree fit together, and why don't two copies always help?",
      answer:
        "**FMEA** goes from the parts up. For each part I ask how it can fail and what happens then. That finds failures nobody had thought of.\n\nA **fault tree** goes from the hazard down. I ask what could cause it, and which failures have to come together. If one failure is enough by itself, the design has to change.\n\nThen I count: how many failures slip through, part by part. I begin with the biggest number.\n\nTwo copies only help if they don't fail **together**. If they share the core, the clock, the power or a mistake in the program, one cause breaks both.",
      left: "the limits for each safety level, the calculation in C, hidden faults, and failure words for software",
    },
  ],
};
