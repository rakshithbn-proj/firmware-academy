import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-safety-lesson-scripts.md. Rates, limits and the 500 hours are from the written lesson.
export const arp4754: PlayLesson = {
  slug: "arp4754a-arp4761",
  title: "The check that came too rarely",
  minutes: 7,
  thread: { name: "check", md: "does the comparator still work?" },
  screens: [
    {
      kind: "context",
      where: "A plane. Two computers calculate how far the elevator moves, the flap at the tail that points the nose up or down.",
      happening:
        "A **comparator** compares the two. If they differ, it switches them off, and a backup takes over. Shortly before the first flight, the safety team recalculates, and the plane is **25 times too dangerous**. No part has changed. You'll follow the check of this comparator through the whole lesson.",
      words: [
        { term: "Level", meaning: "a letter, from A to E. A means: if this software is wrong, the plane could be lost." },
        { term: "Flight hour", meaning: "one hour in the air. Planes count risks per flight hour." },
        { term: "Hidden fault", meaning: "something is broken, and nobody notices." },
      ],
      why: "\"Where does your software's level come from?\" Many engineers can't answer that.",
      watch: "how long a fault can stay hidden.",
    },
    { kind: "scene", title: "Where the letter comes from", scene: "check-letter" },
    {
      kind: "scene",
      title: "How bad is it?",
      md: "Three things that can go wrong in the same plane. The worse it is, the rarer it must be.",
      scene: "check-bad",
    },
    { kind: "scene", title: "The fault nobody sees", scene: "check-hidden" },
    {
      kind: "scene",
      title: "How often do you check?",
      md: "The computer and the comparator each fail about once in 100,000 hours. A broken comparator stays broken **until its next test**. How often do you test it?",
      scene: "check-often",
    },
    {
      kind: "fix",
      title: "Which check?",
      md: "The comparator must be tested at least every **20 flight hours**. How do you do that?",
      choices: [
        {
          md: "A mechanic tests it once a year",
          verdict: "Thousands of hours",
          right: false,
          why: "A fault could stay hidden for a whole year of flying.",
        },
        {
          md: "The pilots report when it stops working",
          verdict: "They can't see it",
          right: false,
          why: "That's what **hidden** means: everything looks normal until you need it.",
        },
        {
          md: "The software tests it each time the plane is switched on",
          verdict: "Every few hours",
          right: true,
          why: "It gives the comparator two different numbers on purpose, and sees whether it reacts. That's why firmware has so many **self-tests**.",
        },
      ],
    },
    { kind: "scene", title: "Same check, one more trap", scene: "check-lost" },
    {
      kind: "fix",
      title: "Two weeks to the first flight",
      md: "The comparator is only tested when a mechanic asks for it, about every 500 hours. What do you do?",
      choices: [
        {
          md: "Put the 500 hours into the calculation and carry on",
          verdict: "25 times too often",
          right: false,
          why: "Then the calculation is honest, but the plane isn't safe enough.",
        },
        {
          md: "Build the test at every start, as planned, and prove that it works",
          verdict: "Back below the limit",
          right: true,
          why: "And from now on, every assumption of the safety team becomes a **requirement** with a test, so that none gets lost.",
        },
        {
          md: "Review the comparator's code once more",
          verdict: "Parts still break",
          right: false,
          why: "Its code may be perfect. One day a part of the chip fails, and then somebody has to notice.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Where does the level of your software come from?",
      answer:
        "From the **safety work** on the whole plane. For each function somebody asks: what happens if it goes wrong? If the plane could be lost, that may happen at most once in a **billion** flight hours, and never because of one single fault. Then the software is level A.\n\nThe safety team then calculates whether the design is good enough. For that it assumes things, for example that the comparator is tested at every start.\n\nEach of these assumptions has to reach me as a **requirement**, with a test. If I can't meet one, I tell the safety team, and they calculate again.\n\nAt the end they check with the finished plane whether everything they assumed is true.",
      left: "the names of all the analyses, lower levels for independent parts, and the calculation in C",
    },
  ],
};
