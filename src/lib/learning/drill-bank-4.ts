// Drill bank, part 4: behavioural (PW-31).
// Every factual claim here is taught (with sources or verified code) in the lessons each drill links.
import type { Drill } from "./drills";

export const drillsPart4: Drill[] = [
  // ─── Behavioural ───────────────────────────────────────────────────────────
  {
    slug: "mistake-and-learning",
    title: "A mistake that reached someone else",
    category: "behavioural",
    level: "advanced",
    minutes: 6,
    prompt: `"Tell me about a mistake of yours that had real consequences." Answer as you would in the interview, about 3 minutes spoken. Use a real mistake of your own; a disguised success is a non-answer.`,
    rubric: [
      { id: "real", label: "A real mistake with a real consequence (field issue, lost time, a wrong decision), stated plainly", critical: true },
      { id: "own", label: "Owns it: 'I decided', 'I missed', without blaming the schedule, the tools or a colleague", critical: true },
      { id: "response", label: "What you did first: told the people affected, limited the damage, then looked for the cause" },
      { id: "change", label: "A lasting change that catches the same class of mistake (test, check, review rule), not only 'I am more careful'" },
      { id: "balance", label: "Little time on the background, most of it on the response and the change" },
    ],
    modelAnswer: `A strong answer has this shape. The content is an illustration; tell your own.

- **Situation and mistake (short):** "I released a motor-controller update after testing it on the current board revision only. About 200 units in the field had the previous revision, with a different current-sense gain."
- **Consequence:** "Those units tripped their overcurrent limit at start-up. A customer's line stood still for half a day."
- **First response:** "I told the customer contact and my lead within the hour, with what I knew and what I didn't. We rolled those units back the same evening with the previous image."
- **Cause, owned:** "The release notes listed both revisions. I had read them and assumed that the gain was calibrated at run time. I didn't check."
- **Change:** "The bootloader now refuses an image whose manifest doesn't list the board revision, and the release test runs on every supported revision. That check has since stopped two wrong images before release."
- **Learning:** "I write down assumptions about hardware in the review, because the ones I don't write down are the ones nobody can question."

Interviewers listen for whether the mistake is real, whether you told people early, and whether the fix protects others from the same mistake.`,
    pitfalls: [
      "A humblebrag ('I work too hard') or a mistake with no consequence",
      "Explaining at length why it was understandable",
      "Ending at the fix, with nothing that prevents the next one",
    ],
    followUps: [
      {
        id: "tell",
        question: "How did you decide whom to tell, and when?",
        keyPoints: [
          "Early, before having the full explanation, starting with whoever could be harmed",
          "Separated what was known, what was suspected and when the next update would come",
          "Did not wait to be asked",
        ],
      },
      {
        id: "team",
        question: "If a colleague made the same mistake today, what would you do?",
        keyPoints: [
          "Treat it as a gap in the process first: why was it possible?",
          "Private, specific feedback; no blame in public",
          "Blameless review with an action that has an owner and a date",
        ],
      },
      {
        id: "pattern",
        question: "What feedback have you heard more than once about yourself?",
        keyPoints: [
          "A real pattern, linked to the story if it fits",
          "What you do about it now, with an example",
          "How you know whether it is improving",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews"],
  },
  {
    slug: "undefined-problem",
    title: "A problem nobody owned",
    category: "behavioural",
    level: "senior",
    minutes: 7,
    prompt: `"Describe a problem with no clear owner or definition. What did you do?" Answer as you would in the interview, with a real example of your own.`,
    rubric: [
      { id: "ambiguity", label: "The problem really was undefined: conflicting symptoms, no owner or no agreed goal", critical: true },
      { id: "frame", label: "How you turned it into a defined problem: a measurement, a written problem statement, a boundary", critical: true },
      { id: "decide", label: "Decisions made with incomplete information, and what would have changed your mind" },
      { id: "align", label: "Got agreement on ownership and priority instead of quietly doing everything yourself" },
      { id: "result", label: "Measured outcome, including who owns it now" },
    ],
    modelAnswer: `A strong answer has this shape. The content is an illustration; tell your own.

- **Situation:** "Our gateway 'sometimes felt slow' to customers. The network, application and platform teams each had data showing that it wasn't them."
- **Framing:** "I took a week to define it. I wrote one page: which operation, measured where, and what counts as slow. I added timestamps at four hand-over points, so for the first time all three teams looked at the same number."
- **Decision under uncertainty:** "After three days, 80 % of the slow cases had their delay in the platform queue, from 30 samples. That was enough to start there. I wrote down that if the share fell below half after 200 samples, we would stop and look again."
- **Alignment:** "I proposed that the platform team should own the metric, not only the fix, and agreed with the other two leads what they would stop investigating."
- **Result:** "The 99th percentile fell from 900 ms to 140 ms in six weeks. The metric is on the platform team's dashboard, with an alert, and I'm no longer needed for it."

At senior level the interviewer checks that you can turn a complaint into a problem somebody can solve. At staff level they also ask why this problem deserved the time.`,
    pitfalls: [
      "A hard but well-defined task, which shows skill but not handling of ambiguity",
      "Waiting for someone to define it, or starting to build before anyone agreed on the problem",
      "No hand-over: you are still the only one who can look after it",
    ],
    followUps: [
      {
        id: "wrongframe",
        question: "What if your framing had been wrong? How would you have noticed?",
        keyPoints: [
          "Named a result in advance that would contradict it",
          "Checked early with cheap data, before the expensive work",
          "An example of adjusting the framing",
        ],
      },
      {
        id: "notworth",
        question: "How did you decide that this was worth your time compared with your planned work?",
        keyPoints: [
          "Estimated the cost of leaving it (customers, hours, risk)",
          "Limited the investigation in time before asking for more",
          "Agreed the trade-off with your manager instead of absorbing it silently",
        ],
      },
      {
        id: "others",
        question: "One of the teams disagreed that it was their problem. What did you do?",
        keyPoints: [
          "Asked what evidence would convince them, and collected it with them",
          "Kept to shared data and the customer's view, not fault",
          "Escalated together, with both views written down, if it stayed open",
        ],
      },
    ],
    lessons: ["senior-behavioural-interviews", "debugging-methodology"],
  },
];
