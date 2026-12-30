import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-system-design-lesson-scripts.md. Stages and sums are the written lesson's, computed in pedal-model.ts.
export const architectureMethod: PlayLesson = {
  slug: "system-architecture-method",
  title: "The brake that was late once",
  minutes: 8,
  thread: { name: "brake", md: "within 50 ms of the pedal" },
  screens: [
    {
      kind: "context",
      where: "A car with an electric brake. No pipe leads from the pedal to the wheel any more, only sensors, messages and code.",
      happening:
        "The brake has to act within **50 milliseconds** of the pedal. 999 of 1000 tests were fine. One took **58**. \"Just test again\", somebody says. You'll follow this one way, from pedal to brake, through the whole lesson.",
      words: [
        { term: "Requirement", meaning: "a sentence that says what the system must do, so that you can test it." },
        { term: "Stage", meaning: "one step on the way, for example the sensor or a message." },
        { term: "Period", meaning: "how often a stage looks for something new." },
      ],
      why: "\"How do you design a new system?\" is the big question for senior engineers.",
      watch: "what you know before the first test.",
    },
    { kind: "scene", title: "Before the boxes", scene: "pedal-wish" },
    { kind: "scene", title: "Just missed", scene: "pedal-missed" },
    {
      kind: "steps",
      title: "Add it up",
      md: "Every stage can just miss the new value. So the longest way is: all periods, plus all the work. In ms:",
      code: "stage         period   work\nsensor             2    0.5\nmessage            5    1\ncalculation       10    4\nmessage            5    1\nmotor              1    0.5",
      steps: [
        { md: "Just missed: 2 ms. Then the sensor's work: 0.5. So **2.5** so far.", line: 2 },
        { md: "The message to the computer adds 5 + 1. That's **8.5**.", line: 3 },
        { md: "The calculation adds 10 + 4: **22.5**. This is the biggest piece.", line: 4 },
        { md: "The message to the brake: 5 + 1, so **28.5**.", line: 5 },
        { md: "And the motor: 1 + 0.5. Together **30 ms**.", line: 6 },
      ],
      end: "30 of 50 ms. And 23 of those 30 are waiting, not working.",
    },
    {
      kind: "scene",
      title: "What makes it faster?",
      md: "Two ideas to make the way shorter. Compare them.",
      scene: "pedal-faster",
    },
    {
      kind: "fix",
      title: "One number for the report",
      md: "On the test bench you measured 100 times: mostly 14 ms, once **21**. The sum says 30. Which number is the **longest way**?",
      choices: [
        {
          md: "21 ms, it was really measured",
          verdict: "The longest so far",
          right: false,
          why: "In no test did **all five** stages just miss at once. That's rare, but in a million cars it happens every day.",
        },
        {
          md: "30 ms, the sum",
          verdict: "That's it",
          right: true,
          why: "A test shows what happened. The sum shows what **can** happen. Your tests must stay below it, otherwise the sum is wrong.",
        },
        {
          md: "14 ms, that's what drivers usually get",
          verdict: "Usually isn't always",
          right: false,
          why: "The requirement doesn't say \"usually\". It holds for every single time.",
        },
      ],
    },
    { kind: "scene", title: "Same brake, one more trap", scene: "pedal-later" },
    {
      kind: "fix",
      title: "One of 1000 was late",
      md: "So 58 ms was no accident: up to 59 are possible now. What do you do?",
      choices: [
        {
          md: "Test 1000 more times",
          verdict: "It stays possible",
          right: false,
          why: "Perhaps all 1000 are fine. The car can still need 59 ms.",
        },
        {
          md: "Make the calculation faster, 4 ms instead of 8",
          verdict: "55 ms: still too long",
          right: false,
          why: "The work isn't the big piece. The **waiting** is.",
        },
        {
          md: "Start the calculation as soon as the message arrives",
          verdict: "39 ms",
          right: true,
          why: "That takes out the 20 ms of waiting. Then you write the new sum down, so that the next change is **added up** too.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you approach the design of a new system? Think of the brake, from the 50 ms to the new sum.",
      answer:
        "I start with the **requirements**, not with the boxes. Who uses it, and what must it do? The important ones get a number that can be tested, such as 50 ms from pedal to brake.\n\nThen I split the way into stages, and give each stage its share. That's the **budget**. For time, I add up the longest case: each stage can just miss a value, so I count its period plus its work.\n\nIf it doesn't fit, I look for the biggest piece. Often that's waiting, not calculating.\n\nI write down each big decision, and why. After **every change** I add it up again. Tests then confirm the sum, they don't replace it.",
      left: "patterns for good requirements, how to compare designs, what belongs in hardware, and how to describe interfaces",
    },
  ],
};
