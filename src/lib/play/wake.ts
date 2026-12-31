import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-gpu-lesson-scripts.md.
export const gpuOverview: PlayLesson = {
  slug: "gpu-architecture-overview",
  title: "The first job after sleep",
  minutes: 6,
  thread: { name: "job", md: "the first job after waking" },
  screens: [
    {
      kind: "context",
      where: "A laptop with a graphics chip, a GPU. You work on its driver and on the software inside the chip.",
      happening:
        "Somebody opens the lid. The screen stays **frozen for ten seconds**. Then everything works, until the laptop sleeps again. You'll follow the first job after waking through the whole lesson.",
      words: [
        { term: "GPU", meaning: "a chip with thousands of small cores that calculate at the same time, for pictures and for AI." },
        { term: "Job", meaning: "a list of commands for the GPU, such as \"draw this window\"." },
        { term: "Firmware", meaning: "software that runs inside a device. A GPU has several small processors with their own firmware." },
      ],
      why: "GPU firmware jobs start here: which part does what, and where does it stop?",
      watch: "who fetches the commands.",
    },
    { kind: "scene", title: "The way of a job", scene: "wake-path" },
    {
      kind: "scene",
      title: "Where is it stuck?",
      md: "The laptop has just woken up, and the screen is frozen. Tap each part to look at it.",
      scene: "wake-look",
    },
    {
      kind: "fix",
      title: "What's broken?",
      md: "The commands are in the queue, and the doorbell has rung. The command processor's counter stands still, and the cores have nothing to do. What's wrong?",
      choices: [
        {
          md: "The driver has sent a bad job",
          verdict: "It hasn't been read",
          right: false,
          why: "Nobody has even fetched the commands yet. A bad job can only do harm once it runs.",
        },
        {
          md: "The command processor isn't running",
          verdict: "That's it",
          right: true,
          why: "Its counter should go up all the time. If it isn't running, nobody fetches commands, and everything behind it waits.",
        },
        {
          md: "The cores have crashed",
          verdict: "They're just waiting",
          right: false,
          why: "They never got any work. The job stopped **before** them.",
        },
      ],
    },
    { kind: "scene", title: "Where its firmware went", scene: "wake-sleep" },
    {
      kind: "fix",
      title: "Where do you repair it?",
      md: "The reset gets the GPU going again, but only after ten seconds. What do you change?",
      choices: [
        {
          md: "Reset after one second instead of ten",
          verdict: "Still broken",
          right: false,
          why: "Now the screen freezes for one second, every time. The reset only **hides** the mistake. And a job that really needs two seconds gets killed.",
        },
        {
          md: "Load the firmware when waking up, as when switching on",
          verdict: "No freeze",
          right: true,
          why: "Sleep empties that memory, so waking has to do the same as switching on. Then add a test that sends a job right after waking.",
        },
        {
          md: "Leave the GPU's power on during sleep",
          verdict: "An empty battery",
          right: false,
          why: "It would work. But switching off is what sleep is for.",
        },
      ],
    },
    { kind: "scene", title: "Same job, one more trap", scene: "wake-ready" },
    {
      kind: "fix",
      title: "When may the job go?",
      md: "The firmware needs a moment to start, and not always the same. When does the driver ring the doorbell for the first job?",
      choices: [
        {
          md: "10 ms after loading. That was enough in every test",
          verdict: "Until it isn't",
          right: false,
          why: "One day it takes 11 ms, on a cold morning or with newer firmware. Then the freeze is back, and it's rare.",
        },
        {
          md: "When the firmware says that it's ready",
          verdict: "Always right",
          right: true,
          why: "The driver waits for that message, and not for a time. But it does set a **limit**: if there's no message at all, it reports an error.",
        },
        {
          md: "At once, and then again to be safe",
          verdict: "Both can be too early",
          right: false,
          why: "Nobody is listening yet, so **both** rings can be lost. Then the job lies in the queue, and the screen is frozen again.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Describe a GPU from a firmware engineer's point of view. Follow one job through it.",
      answer:
        "Most of a GPU is **cores**, thousands of small ones that calculate at the same time. Around them are small processors that run **firmware**.\n\nThe most important one is the **command processor**. The driver writes commands into a queue in memory and rings a doorbell. The command processor fetches them, gives the work to the cores, and reports when it's done.\n\nAnother small processor checks that all firmware is genuine before it may run.\n\nSo when a job hangs, I follow its way and look for the **first** part that didn't do its step. After sleep, I check first that the firmware was loaded and has said it's ready.",
      left: "caches and memory, how to estimate a GPU's speed on paper, and all the steps of one job in a table",
    },
  ],
};
