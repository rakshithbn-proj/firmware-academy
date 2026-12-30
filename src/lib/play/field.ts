import type { PlayLesson } from "./types";

// Outline: docs/superpowers/specs/2026-12-31-system-design-lesson-scripts.md. The phases and the 2000 mAh sum are the written lesson's.
export const designInterviews: PlayLesson = {
  slug: "embedded-system-design-interviews",
  title: "The 45 minutes that ran out",
  minutes: 7,
  thread: { name: "sensor", md: "two years on one battery" },
  screens: [
    {
      kind: "context",
      where: "A job interview. \"Design a sensor that measures the temperature of a field and sends it to the farmer. You have **45 minutes**.\"",
      happening:
        "The candidate names a chip in the first minute and draws for 40 minutes. Then the interviewer asks: \"How long does the battery last?\" Silence. You'll design this one sensor, from the first question to the last minute.",
      words: [
        { term: "Budget", meaning: "how much you may use, of time, money or here: of the battery." },
        { term: "Block diagram", meaning: "boxes for the parts, and arrows for what goes from one to the next." },
      ],
      why: "Most embedded interviews for senior jobs have this round. There isn't one right answer. They watch **how** you work.",
      watch: "what comes before the drawing.",
    },
    { kind: "scene", title: "45 minutes", scene: "field-minutes" },
    {
      kind: "scene",
      title: "Ask first",
      md: "Choose a question. Look at what the answer changes in your design.",
      scene: "field-ask",
    },
    {
      kind: "steps",
      title: "One small calculation",
      md: "It has to last two years on one battery. How much current may it use? The battery holds 2000 mAh: that's 1 mA for 2000 hours.",
      code: "battery            2000 mAh\ntwo years         17520 h\nmay use on average 0.114 mA\nchip awake            3 mA\nradio sending        10 mA",
      steps: [
        { md: "This is what you have.", line: 1 },
        { md: "2 × 365 days × 24 hours. This is how long it has to last.", line: 2 },
        { md: "2000 divided by 17,520. That's your **budget**: very little.", line: 3 },
        { md: "The chip alone takes 26 times as much as you may use. So it has to **sleep** nearly all the time.", line: 4 },
        { md: "The radio takes 88 times as much. It may only be on for a moment.", line: 5 },
      ],
      end: "Three lines of arithmetic, and you know what kind of sensor it will be.",
    },
    {
      kind: "fix",
      title: "The radio is always on",
      md: "The interviewer says: \"Leave the radio on all the time, so that the farmer can ask at any moment.\" It takes **10 mA** then, and the battery holds 2000 mAh. What do you say?",
      choices: [
        {
          md: "Fine, we'll leave it on",
          verdict: "Empty after 8 days",
          right: false,
          why: "2000 mAh at 10 mA last 200 hours. The two years are gone, and you didn't say so.",
        },
        {
          md: "\"Then the battery lasts 8 days. Is a new value every 10 minutes enough?\"",
          verdict: "That's the job",
          right: true,
          why: "You show what the wish **costs**, with a number, and offer something that fits. Then the interviewer decides.",
        },
        {
          md: "No, that's not possible",
          verdict: "The talk is over",
          right: false,
          why: "With a big battery or a solar panel it would be possible. Say what it costs, not just no.",
        },
      ],
    },
    { kind: "scene", title: "Follow one value", scene: "field-value" },
    { kind: "scene", title: "Same sensor, one more trap", scene: "field-wrong" },
    {
      kind: "fix",
      title: "Ten minutes left",
      md: "You're deep in the details of the radio, and it's going well. The clock says **ten minutes left**. You haven't said a word about failures. What do you do?",
      choices: [
        {
          md: "Finish the radio, it's going so well",
          verdict: "One strong part, no whole",
          right: false,
          why: "They already know that you know radios. What they don't know is whether your sensor survives a winter.",
        },
        {
          md: "Quickly draw a second, better design",
          verdict: "Two half designs",
          right: false,
          why: "Then neither of them is finished. A reason for your first choice is worth more.",
        },
        {
          md: "\"I'd stop here and go through what can go wrong. All right?\"",
          verdict: "You lead the talk",
          right: true,
          why: "You keep an eye on the clock, and you **ask**. If they'd rather hear more about the radio, they'll say so.",
        },
      ],
    },
    {
      kind: "aloud",
      question: "Design a sensor that runs for two years on one battery. How do you begin?",
      answer:
        "First I **ask**: how often is a value needed, how far does it have to go, how many sensors will there be, and what happens without a connection?\n\nThen I **calculate**: 2000 mAh for two years is about 0.11 mA on average. So the chip and the radio have to be off nearly all the time. That decides the design.\n\nThen I draw the blocks, and follow **one value** from the sensor to the farmer. For each big choice I say what else I thought of, and why I didn't take it.\n\nAt the end I leave time for what can go wrong: a stuck chip, a nonsense value, no connection, a bad update. And I sum up what's still open.",
      left: "more questions to ask, more sums, common mistakes, and how to practise in the Design Studio",
    },
  ],
};
