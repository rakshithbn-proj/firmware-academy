import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-safety-lesson-scripts.md. The decision (A && B) || C and its tests are the written lesson's, with names.
export const do178c: PlayLesson = {
  slug: "do-178c",
  title: "The warning that passed every test",
  minutes: 8,
  thread: { name: "warning", md: "low and sinking, or a stall" },
  screens: [
    {
      kind: "context",
      where: "The software of a plane. One line of code decides when a warning sounds in the cockpit.",
      happening:
        "All tests have passed, and every line has run. But in the simulator the warning sounds **high up in the sky**, where nothing is wrong. You'll follow this one warning through the whole lesson.",
      words: [
        { term: "Requirement", meaning: "a sentence that says what the software must do." },
        { term: "Coverage", meaning: "how much of the code has run during the tests." },
        { term: "Level A", meaning: "software that could make a plane crash if it's wrong. It gets the most care." },
      ],
      why: "DO-178C is the rule book for software in planes. Its test for level A is a favourite interview question.",
      watch: "what each test changes.",
    },
    { kind: "scene", title: "From a sentence to a test", scene: "warning-chain" },
    {
      kind: "steps",
      title: "Three tests, all passed",
      md: "The requirement again: warn if the plane is low **and** sinking, **or** in a stall. This was typed:",
      code: "if (sinking || stall) warn();\n\ntest  low  sinking  stall   warns\n 1    yes  yes      no      yes\n 2    no   no       yes     yes\n 3    no   no       no      no",
      steps: [
        { md: "Look closely: **`low` is missing**. Nobody has noticed yet.", line: 1 },
        { md: "Test 1: low and sinking. It should warn, and it does. Passed.", line: 4 },
        { md: "Test 2: a stall. It warns. Passed.", line: 5 },
        { md: "Test 3: nothing is wrong. No warning. Passed.", line: 6 },
      ],
      end: "Every line has run, and all tests passed. And the code is wrong.",
    },
    {
      kind: "scene",
      title: "Try a fourth test",
      md: "Each has the right answer from the requirement, and the answer of the typed code. Which one finds the mistake?",
      scene: "warning-fourth",
    },
    {
      kind: "fix",
      title: "Why that one?",
      md: "Test 1 was: low, sinking, no stall. The one that found it was: **not low**, sinking, no stall. Why did it work?",
      choices: [
        {
          md: "It runs a line that the others don't",
          verdict: "The same line",
          right: false,
          why: "There's only one line, and test 1 has already run it. Running a line isn't enough.",
        },
        {
          md: "Only `low` differs from test 1, so only `low` can change the answer",
          verdict: "That's it",
          right: true,
          why: "The right answer changes from yes to no. The typed code says yes both times, so it **doesn't look** at `low`.",
        },
        {
          md: "It's the first test high up in the air",
          verdict: "Two were already",
          right: false,
          why: "Tests 2 and 3 weren't low either. But there, `sinking` was different too, so nothing pointed to `low`.",
        },
      ],
    },
    { kind: "scene", title: "Each one by itself", scene: "warning-each" },
    { kind: "scene", title: "Same warning, one more trap", scene: "warning-grey" },
    {
      kind: "fix",
      title: "What do you do with it?",
      md: "The grey line switches the warning off if the height sensor is broken. That makes sense, but **no requirement** mentions it. What do you do?",
      choices: [
        {
          md: "Write a test that runs the line",
          verdict: "What should it expect?",
          right: false,
          why: "Without a requirement, nobody knows the right answer. The test would only repeat what the code does.",
        },
        {
          md: "Delete the line",
          verdict: "Then what?",
          right: false,
          why: "Sometimes that's right. But here, a broken sensor would then set off false warnings.",
        },
        {
          md: "Write the missing requirement, show it to the safety team, then test it",
          verdict: "The gap is closed",
          right: true,
          why: "Perhaps the safety team says: don't be silent, tell the pilots. That's why the **sentence** comes before the test.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "What does DO-178C ask of you for level A software? Think of requirements, tests and gaps.",
      answer:
        "It doesn't say how to work. It says what I have to **prove**, and the worse a failure would be, the more that is.\n\nEvery line of code follows from a requirement, and every requirement has a test. I can follow that in **both directions**. For level A, somebody else checks much of my work.\n\nThe tests come from the requirements. Then I measure which code they've run. For level A that includes **MC/DC**: each condition must have changed the decision once, by itself.\n\nA gap isn't filled with a quick test. Either a test is missing, or a requirement, or the code has to go.",
      left: "all five levels, the plans and documents, checking your tools, and a program that checks MC/DC",
    },
  ],
};
