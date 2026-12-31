import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-safety-lesson-scripts.md. Ratings and times are the written lesson's examples; parking and the heater are invented.
export const iso26262: PlayLesson = {
  slug: "iso-26262-fundamentals",
  title: "The wheel that turned by itself",
  minutes: 8,
  thread: { name: "wheel", md: "a motor helps you steer" },
  screens: [
    {
      kind: "context",
      where: "A car with electric steering. A motor helps you turn the wheel, and your firmware tells it how much.",
      happening:
        "If the firmware goes wrong, the motor could **turn the wheel by itself**, at full speed on the motorway. Your job is to make sure that this never hurts anybody. You'll follow this one wheel through the whole lesson.",
      words: [
        { term: "ISO 26262", meaning: "the standard for electronics in cars that must not fail dangerously." },
        { term: "ASIL", meaning: "a letter from A to D. D means: the most care." },
        { term: "Safe state", meaning: "where the system goes when something is wrong. Here: motor off, you steer by hand." },
      ],
      why: "Every car company asks how a danger becomes a requirement for your code.",
      watch: "the 50 milliseconds.",
    },
    { kind: "scene", title: "Three questions", scene: "wheel-questions" },
    {
      kind: "scene",
      title: "Which letter?",
      md: "The same steering can go wrong in several ways. Choose one.",
      scene: "wheel-letter",
    },
    { kind: "scene", title: "50 milliseconds", scene: "wheel-time" },
    {
      kind: "scene",
      title: "How many bad checks?",
      md: "The firmware checks every 5 ms. How many bad checks in a row does it take before the motor is switched off?",
      scene: "wheel-checks",
    },
    {
      kind: "fix",
      title: "A slower switch",
      md: "A cheaper switch needs **35 ms** to cut the motor off, not 12. You stay with 3 bad checks, so that makes 15 + 5 + 35 ms. The motor must be off within 50. What do you say?",
      choices: [
        {
          md: "Fine, the software stays the same",
          verdict: "55 ms: too late",
          right: false,
          why: "The 50 ms are for the **whole way**. If one part gets slower, another one has to get faster.",
        },
        {
          md: "Fine, if we allow 60 ms from now on",
          verdict: "Not yours to choose",
          right: false,
          why: "The 50 ms come from the car: after that, it's in the next lane. A cheaper switch doesn't change that.",
        },
        {
          md: "Only if we check and react every 2 ms, not every 5",
          verdict: "43 ms",
          right: true,
          why: "3 checks take 6 ms, the reaction 2, the switch 35. Then you measure it on the real hardware, with a **fault put in on purpose**.",
        },
      ],
    },
    { kind: "scene", title: "Same wheel, one more trap", scene: "wheel-heater" },
    {
      kind: "fix",
      title: "One more function",
      md: "A light on the steering wheel is added too, also QM, on the same chip. Its code was tested for weeks. What does it need before it may run next to the steering?",
      choices: [
        {
          md: "A wall around its memory. That's enough",
          verdict: "Only half of it",
          right: false,
          why: "The steering's numbers are safe then. But if the light gets stuck, the steering's code doesn't get to run, and nobody checks anything.",
        },
        {
          md: "A wall around its memory, and a limit on its time",
          verdict: "Two walls",
          right: true,
          why: "A simple function can disturb an important one through **memory**, through **time**, and through wrong messages. Each way needs its own wall.",
        },
        {
          md: "Nothing, it has been tested so well",
          verdict: "One bug is enough",
          right: false,
          why: "Without walls, you'd have to build the light with as much care as the steering. The walls are there so that you don't have to.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How does ISO 26262 turn a danger into requirements for your code?",
      answer:
        "I start with what can go wrong in the car, and in which situation. Three questions follow: how **bad** is it, how **often** is the car in that situation, and can the driver still **save** it? That gives a letter, from QM to D.\n\nEach danger gets a goal, such as \"the wheel never turns by itself\", a **safe state** and a time limit. My firmware has to notice the fault and reach the safe state within that time. So the checks, the reaction and the switch share those milliseconds.\n\nIf simpler code runs on the same chip, I show that it can't disturb the important code, neither through memory nor through time.\n\nEvery requirement can be followed from the danger down to a test, and back.",
      left: "splitting a D into two smaller letters, the names of all the documents, and which tests each letter asks for",
    },
  ],
};
