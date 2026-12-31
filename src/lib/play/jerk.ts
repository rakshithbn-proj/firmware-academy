import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-real-time-lesson-scripts.md.
export const tasksScheduling: PlayLesson = {
  slug: "tasks-and-scheduling",
  title: "The motor that jerked",
  minutes: 7,
  thread: { name: "motor", md: "one small step, due every 1 ms" },
  screens: [
    {
      kind: "context",
      where: "A machine with one small processor. It turns a motor and shows numbers on a display.",
      happening:
        "The motor needs a small step **every 1 ms**. Most of the time it runs smoothly. But whenever the display is drawn, it **jerks**. You'll follow this motor step through the whole lesson.",
      words: [
        { term: "Task", meaning: "one job of the firmware, written as if it had the processor to itself." },
        { term: "Priority", meaning: "a number that says which task goes first." },
        { term: "Scheduler", meaning: "the part of a small operating system (an RTOS) that decides which task runs now." },
      ],
      why: "\"How does an RTOS decide what runs?\" opens many firmware interviews.",
      watch: "what the motor step has to wait for.",
    },
    { kind: "scene", title: "One after the other", scene: "jerk-turns" },
    {
      kind: "scene",
      title: "Who goes first?",
      md: "The motor step needs 0.2 ms, every 1 ms. Drawing the display needs 3 ms. Choose who goes first.",
      scene: "jerk-first",
    },
    {
      kind: "fix",
      title: "One more task",
      md: "A third task writes a safety log, **once a second**. That takes 5 ms. The law demands it, so it's very important. Where does it go?",
      choices: [
        {
          md: "At the top, because it's so important",
          verdict: "The motor jerks",
          right: false,
          why: "Once a second, the motor would wait for 5 ms. Priority isn't about being important.",
        },
        {
          md: "Below the motor: it has a whole second",
          verdict: "Both are in time",
          right: true,
          why: "Who has the **least time** goes first. The log is interrupted by a few motor steps, and is still done long before the second is over.",
        },
        {
          md: "The same as the motor, to be fair",
          verdict: "Up to 1 ms late",
          right: false,
          why: "Then they take turns, 1 ms each. You saw it with the display: the step can be up to 1 ms late.",
        },
      ],
    },
    { kind: "scene", title: "It still jerks", scene: "jerk-locked" },
    {
      kind: "fix",
      title: "Who may switch them off?",
      md: "Three other places in the firmware switch interrupts off for a while. The motor needs a step every 1 ms. Which place is fine?",
      choices: [
        {
          md: "Until the display answers: nobody knows how long",
          verdict: "Who knows how long?",
          right: false,
          why: "If the display is slow, the motor stops. Never wait for anything while interrupts are off.",
        },
        {
          md: "Changing 2 settings of the chip together: less than 0.001 ms",
          verdict: "Far below 1 ms",
          right: true,
          why: "It's over in less than a **microsecond**, a thousandth of a millisecond. The motor doesn't notice.",
        },
        {
          md: "Saving a page so that it survives switching off: 3 ms",
          verdict: "Several steps missing",
          right: false,
          why: "Such memory (flash) is slow. That's as long as drawing the display, and the motor jerks again.",
        },
      ],
    },
    { kind: "scene", title: "Same motor, one more trap", scene: "jerk-ticks" },
    {
      kind: "fix",
      title: "What do you do?",
      md: "The 100 ticks a second save battery, so they stay. The motor still needs a step every 1 ms. What do you change?",
      choices: [
        {
          md: "Wait 1 tick instead of 0",
          verdict: "A step every 10 ms",
          right: false,
          why: "One tick is now 10 ms. The display works again, but the motor gets one step instead of ten.",
        },
        {
          md: "Put the display above the motor",
          verdict: "It jerks again",
          right: false,
          why: "Then the motor waits for 3 ms at every drawing. That's where you started.",
        },
        {
          md: "Let a timer in the chip, separate from the ticks, wake the motor task every 1 ms",
          verdict: "Exact, without ticks",
          right: true,
          why: "A **hardware timer** counts by itself and raises an **interrupt**. The motor task sleeps in between, so the display gets its turn.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How does an RTOS decide what runs, and how do you make sure that every step comes in time?",
      answer:
        "Of all tasks that aren't sleeping, the one with the **highest priority** runs. When a more urgent one wakes up, it interrupts the other. Tasks with the same priority take turns, tick by tick.\n\nI give the highest priority to the task with the **shortest time** to finish, not to the most important one.\n\nA task that waits must **sleep**, so that the others can run. And interrupts stay off for microseconds at most, because as long as they're off nobody can be woken.\n\nDelays are counted in **ticks** and rounded down. For exact times I use a hardware timer. In the end I measure whether every step comes in time.",
      left: "the states of a task, how a switch works on a Cortex-M, how big a stack must be, and how to measure all this",
    },
  ],
};
