import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-real-time-lesson-scripts.md. The numbers are set A and the CAN case of the written lesson.
export const schedulability: PlayLesson = {
  slug: "rt-schedulability-analysis",
  title: "The report that was late on paper too",
  minutes: 7,
  thread: { name: "Report", md: "3 ms of work in every 12 ms" },
  screens: [
    {
      kind: "context",
      where: "A controller in a car. Three tasks share one processor: Motor, Sensor and Report.",
      happening:
        "Every task has to be done before it's due again. Report is the last in line. In the tests it was always in time. In the car it's **sometimes late**. You'll follow Report through the whole lesson.",
      words: [
        { term: "Period", meaning: "how often a task has to run. Report's is 12 ms." },
        { term: "Deadline", meaning: "when it must be done. Here: before its next period starts." },
        { term: "Worst case", meaning: "the longest it can ever take, not the longest you've seen." },
      ],
      why: "\"How do you know that your tasks are in time?\" is asked for cars, planes and medical devices.",
      watch: "how often the others get in before Report.",
    },
    { kind: "scene", title: "All at once", scene: "report-start" },
    {
      kind: "scene",
      title: "Who goes first?",
      md: "All three start together. Choose who goes first, and see when each one is done at the latest.",
      scene: "report-order",
    },
    {
      kind: "steps",
      title: "Work it out on paper",
      md: "Motor goes first again. You can find Report's 10 ms without a drawing. Guess a time, and count the work that comes in until then.",
      code: "      Report Motor Sensor\n 3 ms:  3  +  1  +  2  =  6\n 6 ms:  3  +  2  +  2  =  7\n 7 ms:  3  +  2  +  4  =  9\n 9 ms:  3  +  3  +  4  = 10\n10 ms:  3  +  3  +  4  = 10",
      steps: [
        { md: "Report needs 3 ms, so guess **3**. In that time Motor comes once (1 ms) and Sensor once (2 ms). That's 6 ms of work, so 3 was too short.", line: 2 },
        { md: "Take that 6 as the next guess. In **6** ms, Motor comes at 0 and at 4: twice. That's 7 ms of work.", line: 3 },
        { md: "So guess **7**. Sensor has come again, at 6. Now it's 9 ms.", line: 4 },
        { md: "Guess **9**. Motor comes a third time, at 8. That makes 10.", line: 5 },
        { md: "Guess **10**, and get 10. Nobody else comes in. That's the answer.", line: 6 },
      ],
      end: "Report is done after 10 ms at the latest. It has 12.",
    },
    {
      kind: "fix",
      title: "A day of tests",
      md: "You run the controller for a day. Report never takes longer than **8 ms**. On paper it's 10. Which number do you write into the safety document?",
      choices: [
        {
          md: "8, because it's measured",
          verdict: "Just luck, so far",
          right: false,
          why: "On that day the three never started at the same moment. In some car they will.",
        },
        {
          md: "9, the middle",
          verdict: "Means nothing",
          right: false,
          why: "Report may need 10, so 9 is simply wrong. The worst case can't be averaged.",
        },
        {
          md: "10, from the paper",
          verdict: "The worst case",
          right: true,
          why: "One day all three start **together**. The calculation covers that day, and a test only shows what happened to happen.",
        },
      ],
    },
    { kind: "scene", title: "Same Report, one more trap", scene: "report-can" },
    {
      kind: "fix",
      title: "What helps?",
      md: "Add up the work of all three tasks and of CAN: the processor is 93 % busy. And still, Report can need 15 ms: 3 of its own, 4 for Motor, 6 for Sensor, 2 for CAN. What do you do?",
      choices: [
        {
          md: "Nothing: 7 % is still free",
          verdict: "Free, but too late",
          right: false,
          why: "The free time comes **after** the deadline. That doesn't help Report.",
        },
        {
          md: "Cut Sensor's work from 2 ms to 1 ms",
          verdict: "Done after 9 ms",
          right: true,
          why: "Now it's 3 + 3 + 2, and 1 for CAN: **9**. Report is done sooner, so fewer others get in before it. There's some room again.",
        },
        {
          md: "Let Report go first",
          verdict: "Now Sensor is late",
          right: false,
          why: "You saw it: even without the interrupt, Sensor then needs 7 ms and has 6.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "How do you know that your tasks will meet their deadlines?",
      answer:
        "For every task I write down its longest **work time**, its period and its deadline. **Interrupts** are on the list too, at the very top.\n\nThe shortest period gets the highest priority. The worst case is when all of them start at the **same time**.\n\nFor each task I calculate when it's done then: its own work, plus the work of everyone who gets in before it. I repeat that until the number stays the same, and compare it with the deadline.\n\nA processor that isn't full proves nothing, and neither does a day of tests. The calculation does, if nothing is missing from the list.",
      left: "the 69 % rule, tasks that share a lock, scheduling by the nearest deadline, and the calculation in C",
    },
  ],
};
