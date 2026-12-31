import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-maths-lesson-scripts.md. Built around the written lesson's "Debug this" answer; the details are invented.
export const behavioural: PlayLesson = {
  slug: "senior-behavioural-interviews",
  title: "The story without an \"I\"",
  minutes: 7,
  thread: { name: "story", md: "devices that didn't start in the cold" },
  screens: [
    {
      kind: "context",
      where: "A job interview for a senior position. The technical part went well. Then: \"Tell me about a **difficult project**.\"",
      happening:
        "The candidate really did save a project. They say: \"We had a tight schedule and lots of problems. We all worked hard, and in the end the customer was happy.\" They **don't get the job**. You'll tell this one story again, until it shows what they did.",
      words: [
        { term: "Behavioural question", meaning: "\"Tell me about a time when ...\". They want a true story, not an opinion." },
      ],
      why: "For senior jobs, this part counts as much as the technical one. Good engineers often fail here.",
      watch: "what the interviewer can write down.",
    },
    { kind: "scene", title: "What do they write down?", scene: "story-notes" },
    { kind: "scene", title: "Four parts", scene: "story-parts" },
    {
      kind: "scene",
      title: "Vague or real?",
      md: "Here's the same story, part by part. On top is what the candidate said, below it what really happened.",
      scene: "story-real",
    },
    {
      kind: "fix",
      title: "The most important part",
      md: "Most of the time belongs to the **action**. Which sentence do you want in there?",
      choices: [
        {
          md: "\"We looked at the problem from all sides and found a good solution.\"",
          verdict: "Who, and what?",
          right: false,
          why: "Perhaps you found it, or perhaps you only sat there. They can't tell, so they can't write anything down.",
        },
        {
          md: "\"I could replace a part on every board, or change the start in the firmware. I chose the firmware, because it cost no time.\"",
          verdict: "A decision, with a reason",
          right: true,
          why: "It says \"I\". It shows **two ways**, and why you took this one. That's what they want to know: how you decide.",
        },
        {
          md: "\"I worked every weekend for two months.\"",
          verdict: "Effort isn't a decision",
          right: false,
          why: "It's an \"I\", but it doesn't show what you can do. Perhaps better planning would have saved the weekends.",
        },
      ],
    },
    { kind: "scene", title: "Same story, one more trap", scene: "story-mistake" },
    {
      kind: "fix",
      title: "And the hardware lead?",
      md: "The hardware lead wanted to replace the memory, not change the firmware. The interviewer asks: \"How did you deal with that?\" They want to hear how you treat **colleagues**. What do you answer?",
      choices: [
        {
          md: "\"They were wrong, and in the end everybody saw that.\"",
          verdict: "What will you say about us?",
          right: false,
          why: "Perhaps it's true. But they hear someone who wants to win, and who talks badly about colleagues.",
        },
        {
          md: "\"I went straight to our boss, who decided.\"",
          verdict: "One step too early",
          right: false,
          why: "Sometimes that's necessary. But first they want to see that you can settle it **yourself**.",
        },
        {
          md: "\"I showed them my measurements, first just the two of us, and asked what I was missing.\"",
          verdict: "Data, respect, and a question",
          right: true,
          why: "You had numbers, didn't embarrass anybody, and **listened**. If you were partly wrong, say that too. It makes the story stronger.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Tell me about a time when a project was at risk. Take a true story of your own: situation (what was at risk?), task (your job), action (what you did, and why), result (in numbers).",
      answer:
        "This is how the story from this lesson sounds. Put your own in its place, and only true ones.\n\n\"**Eight weeks** before production started, 3 of 100 devices didn't start in the cold. I was asked to solve it.\n\n**I** put 40 boards into the cold chamber and measured each start. The memory needed longer than the firmware waited. We could replace a part, or change the firmware. I chose the firmware, showed the hardware lead my measurements, and we tested it together.\n\nAfter that, **0 of 2000** failed, and production began on time. Two other projects use the test today.\n\nWhat I do **differently** now: the cold test comes at the start of a project.\"",
      left: "what senior and staff level mean, a list of ten questions to prepare, points to rate yourself, and questions for them",
    },
  ],
};
