import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-system-design-lesson-scripts.md. A teaching design, not any vendor's; rates are the written lesson's.
export const autoland: PlayLesson = {
  slug: "autoland-architecture",
  title: "The plane that lands alone",
  minutes: 8,
  thread: { name: "landing", md: "nobody can take over" },
  screens: [
    {
      kind: "context",
      where: "A small plane with one pilot and three passengers. The pilot faints. A passenger presses the red button.",
      happening:
        "Now the plane has to **land by itself**: choose an airport, fly there, land and brake. Nobody on board can help. You design the computers that do it, and you'll stay with this one landing through the whole lesson.",
      words: [
        { term: "Autoland", meaning: "a system that lands the plane without a pilot." },
        { term: "Pair", meaning: "two computers that belong together. One flies, and the other one watches it." },
      ],
      why: "It's a favourite big design question, for planes, drones and cars that drive themselves.",
      watch: "what happens after the first failure.",
    },
    { kind: "scene", title: "Who notices?", scene: "land-notice" },
    { kind: "scene", title: "And then?", scene: "land-then" },
    {
      kind: "scene",
      title: "How often is it gone?",
      md: "One computer fails about once in 100,000 hours. How often would nobody be flying? The limit is once in **1 billion** hours.",
      scene: "land-often",
    },
    {
      kind: "fix",
      title: "Why pairs at all?",
      md: "One pair is gone **twice as often** as one computer. A colleague says: \"Then let's take two single computers, not two pairs.\" What do you say?",
      choices: [
        {
          md: "Good idea, that saves two computers",
          verdict: "Which one is right?",
          right: false,
          why: "If the two want different things, nobody knows which one is wrong. And a wrong one simply flies on, into the ground.",
        },
        {
          md: "No. A single computer doesn't notice that it's wrong",
          verdict: "Two different dangers",
          right: true,
          why: "**Wrong** and **gone** are different. Inside a pair, one watches the other, so nothing wrong gets out. The second pair is there so that somebody still flies.",
        },
        {
          md: "Fine, if they're the best computers there are",
          verdict: "Every part fails",
          right: false,
          why: "Better parts fail less often, but never \"not at all\". One failure mustn't be enough.",
        },
      ],
    },
    { kind: "scene", title: "The clever part", scene: "land-clever" },
    { kind: "scene", title: "Same landing, one more trap", scene: "land-antenna" },
    {
      kind: "fix",
      title: "What do you change?",
      md: "Both receivers lost the position because they shared **one antenna**. How do you repair the design?",
      choices: [
        {
          md: "Add a third receiver to the antenna",
          verdict: "Three silent receivers",
          right: false,
          why: "They'd still have the antenna in common. One cable, and all three are gone.",
        },
        {
          md: "A better cable",
          verdict: "Rarer, still possible",
          right: false,
          why: "One single failure would still take everything away. However rare it is, it mustn't be enough.",
        },
        {
          md: "A second antenna with its own cable, and a radar that measures the height",
          verdict: "Nothing in common",
          right: true,
          why: "The radar works in a **different way**, so it doesn't fail for the same reason. Then you go through all the other things that two parts share: power, wires, the program.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Design a system that lands a plane when the pilot can't. Begin with the two dangers: wrong, and gone.",
      answer:
        "I begin with what can go **wrong**, not with the computers. There are two big dangers: the system does something wrong and nobody notices, or it's suddenly gone. Nobody on board can take over, so either could cost the plane.\n\nAgainst **wrong**, I use pairs: one computer flies, one watches, and if they differ, the pair switches itself off. Against **gone**, I use a second pair that flies on.\n\nThen I look for what they **share**: antenna, power, cables, program. One shared part makes all my numbers worthless.\n\nThe clever route planner is too complicated to prove. So a simple program checks each of its routes. And I test it by breaking every part on purpose, first in the lab.",
      left: "all the dangers with their classes, the timing of the control loop, the modes of the landing, and how it's certified",
    },
  ],
};
