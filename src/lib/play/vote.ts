import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-safety-lesson-scripts.md. The 2008 flight is Qantas 72 (ATSB report AO-2008-070), simplified as in the written lesson.
export const redundancy: PlayLesson = {
  slug: "redundancy-and-voting",
  title: "The sensor that shouted",
  minutes: 7,
  thread: { name: "angle", md: "measured by three sensors" },
  screens: [
    {
      kind: "context",
      where: "A plane that is flown by computers. They work with one number all the time: the angle between the wing and the air.",
      happening:
        "The right value is about **2 degrees**. Three sensors measure it. Suddenly one of them says **50**. If the computers believed it, they would push the nose down. You'll follow this angle through the whole lesson.",
      words: [
        { term: "Spike", meaning: "one wild value, and then the right ones again." },
        { term: "Vote", meaning: "making one number out of several, so that one wrong sensor does no harm." },
      ],
      why: "\"You have three sensors. Write the code that combines them\" is a classic interview question.",
      watch: "which value the computers believe.",
    },
    { kind: "scene", title: "Two aren't enough", scene: "vote-two" },
    {
      kind: "scene",
      title: "Average or middle?",
      md: "Three sensors, and two ways to make one number out of them. The true angle is 2 degrees.",
      scene: "vote-middle",
    },
    { kind: "scene", title: "When is it broken?", scene: "vote-count" },
    {
      kind: "fix",
      title: "Two are left",
      md: "The third sensor has been switched off. Now the other two disagree, five times in a row: **2** and **6** degrees. What do you do?",
      choices: [
        {
          md: "Take the average, 4",
          verdict: "Certainly wrong",
          right: false,
          why: "One of them may be right. The average is wrong in any case.",
        },
        {
          md: "Switch off the one that has changed more",
          verdict: "A guess",
          right: false,
          why: "Perhaps the angle really has changed, and the other sensor is stuck.",
        },
        {
          md: "Say that the angle is lost, and fly without it",
          verdict: "Honest and safe",
          right: true,
          why: "With two, you can see **that** something is wrong, but not **which** one. So the plane flies on without this number, and the pilots are told.",
        },
      ],
    },
    { kind: "scene", title: "Same angle, one more trap", scene: "vote-spikes" },
    {
      kind: "fix",
      title: "How do you repair it?",
      md: "After a jump, the software waited 1.2 seconds and then took the next value without looking. What do you change?",
      choices: [
        {
          md: "Check the value again after the wait",
          verdict: "Both spikes are caught",
          right: true,
          why: "**Every** value is checked before it's used. And better still, it's compared with the other two sensors, at any time.",
        },
        {
          md: "Wait for 2.4 seconds",
          verdict: "The same gap, later",
          right: false,
          why: "Then two spikes 2.4 seconds apart get through.",
        },
        {
          md: "Don't wait, take every value at once",
          verdict: "Now each spike gets through",
          right: false,
          why: "The wait had a reason: a single spike must not move the plane.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "You have three sensors for the same value. How do you combine them?",
      answer:
        "I take the **middle** value. One wild sensor can't pull it away, however wrong it is.\n\nThen I compare each sensor with the middle. If one is too far off several times **in a row**, I switch it off, and it stays off. A single spike doesn't count.\n\nWith two left, I can see that they disagree, but not who's right. So then the value is **lost**. The plane flies on without it, and the pilots are told.\n\nVoting doesn't help if the same cause hits two sensors, such as ice. And I test **patterns** of faults, not just single ones. In 2008, two spikes 1.2 seconds apart got through.",
      left: "the voter in C, how to choose the limits, and sensors that tell each computer something different",
    },
  ],
};
