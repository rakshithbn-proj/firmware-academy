import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-30-week-4-lesson-scripts.md. The bug is a lost wake-up. The fix is the usual one on Cortex-M: interrupts
// off from the look to WFI, which an arriving interrupt still ends.
export const debugMethod: PlayLesson = {
  slug: "debugging-methodology",
  title: "The print that hid the bug",
  minutes: 7,
  thread: { name: "reset", md: "once a day, the program starts over" },
  screens: [
    {
      kind: "context",
      where: "A small controller that runs a water pump, with one program and one loop.",
      happening:
        "About **once a day** the program starts over. You add a line that prints a message, to see where it was. And the bug is gone. You'll follow this one reset through the whole lesson.",
      words: [
        { term: "Watchdog", meaning: "a timer in the chip. If the program doesn't report for 25 ms, it starts the program again. That's a **reset**." },
        { term: "Sleep", meaning: "the program stops to save power, until something wakes it." },
        { term: "Answer", meaning: "the program asks a sensor for the pressure. The answer comes a few ms later." },
      ],
      why: "\"Tell me about your hardest bug\" comes up in every firmware interview. They want your method.",
      watch: "what happens when, to a tenth of a millisecond.",
    },
    { kind: "scene", title: "One pass of the loop", scene: "pump-pass" },
    { kind: "scene", title: "The print that hid it", scene: "pump-print" },
    {
      kind: "steps",
      title: "The last thing it did",
      md: "The next reset comes. You read the trace, and these are its last lines.",
      code: "0.0 ms   asks the sensor\n3.0 ms   looks: no answer\n3.1 ms   the answer arrives\n3.2 ms   sleeps",
      steps: [
        { md: "The pass starts as always.", line: 1 },
        { md: "It looks for the answer. Not there yet, so it gets ready to sleep. That takes 0.2 ms.", line: 2 },
        { md: "The answer arrives **in these 0.2 ms**. It can wake a sleeping program, but this one isn't asleep yet.", line: 3 },
        { md: "Now it sleeps, and waits for an answer that has **already come**. Nothing will wake it.", line: 4 },
        { md: "That's the last line. The program can't report any more, and after 25 ms the watchdog resets it.", line: 4 },
      ],
      end: "One line in the wrong order, and you know the cause. No guessing.",
    },
    {
      kind: "scene",
      title: "Make it happen",
      md: "The answer comes a little earlier or later in every pass. Move it, and find the moment that ends in a reset. Then switch on the fix, and try that moment again.",
      scene: "pump-gap",
    },
    {
      kind: "fix",
      title: "Is it fixed?",
      md: "The fix is in the program. How do you show that it works?",
      choices: [
        {
          md: "Let it run for two days, without a reset",
          verdict: "Could be luck",
          right: false,
          why: "It only came about once a day, so two quiet days can happen by chance. With the print you even had a quiet week, and the bug was still there.",
        },
        {
          md: "Send the answer into the gap 500 times, without the fix and with it",
          verdict: "That's proof",
          right: true,
          why: "Without the fix, it resets every time. With it, never. You've shown that the test finds the bug **and** that the bug is gone.",
        },
        {
          md: "Put the print back in, and check that nothing resets",
          verdict: "Proves nothing",
          right: false,
          why: "With the print, it never reset before the fix either. This test passes with the bug and without it.",
        },
      ],
    },
    {
      kind: "scene",
      title: "Which change did it?",
      md: "The version from spring never reset. There have been 128 changes since, and one of them brought the bug in. Your test sends the answer into the gap. Always test the change **in the middle**.",
      scene: "pump-halves",
    },
    { kind: "scene", title: "Same reset, one more trap", scene: "pump-luck" },
    {
      kind: "fix",
      title: "Change 64 passes",
      md: "You look for the change by halving again, but with the weak test: a bad change resets in 1 run out of 20. You run change 64 **once**, and it passes. What now?",
      choices: [
        {
          md: "Go on in 65 to 128",
          verdict: "Too early",
          right: false,
          why: "If that pass was luck, the bad change is in the half you've just thrown away. You'd end at a harmless change, and be sure of it.",
        },
        {
          md: "Run change 64 up to 100 times first",
          verdict: "Now a pass counts",
          right: true,
          why: "One reset, and you know it's bad. 100 passes, and it's good with more than 99 % certainty. Then you can throw half away.",
        },
        {
          md: "Go on in 1 to 63",
          verdict: "Wrong half",
          right: false,
          why: "That's where you'd look if 64 had reset. A pass points the other way, if you can trust it.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "A bug disappears when you add a print. What do you do?",
      answer:
        "It isn't fixed. The print takes milliseconds, so it moved things in time. That tells me the bug **depends on timing**.\n\nI take the print out and write a **trace** into memory instead: a time and an event, a few bytes each, in memory that survives a reset. The last lines show the order of events before the failure.\n\nFrom that I make a test that fails **every time**. I fix the cause, and show the test failing without the fix and passing with it. If I need to know where the bug came from, I halve the list of changes with `git bisect`.",
      left: "how to write down a root cause, and why the tests missed it",
    },
  ],
};
