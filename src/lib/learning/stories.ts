// The learner's own interview stories (PW-31, ADR-048): competencies, questions, self-check. Pure.
// Competencies, scope and rubric follow content/lessons/senior-behavioural-interviews.md.

export const COMPETENCIES = [
  {
    id: "technical-depth",
    title: "Hard technical problem",
    questions: [
      "Tell me about the hardest technical problem you've solved.",
      "Describe a problem where your first explanation was wrong.",
      "Tell me about something you had to learn deeply and fast to solve a problem.",
    ],
  },
  {
    id: "ownership",
    title: "Ownership and delivery under pressure",
    questions: [
      "Tell me about a time a project was at risk. What did you do?",
      "Describe a commitment you could not keep. How did you handle it?",
      "Tell me about work you took on that wasn't your job.",
    ],
  },
  {
    id: "influence",
    title: "Influence without authority",
    questions: [
      "Describe a time you convinced another team to change direction.",
      "Tell me about a standard, tool or process that others adopted because of you.",
      "How did you get people to spend time on something their own roadmap didn't include?",
    ],
  },
  {
    id: "conflict",
    title: "Conflict and disagreement",
    questions: [
      "Tell me about a technical disagreement with a peer or manager.",
      "Tell me about a decision you argued against and then had to support.",
      "Describe working with someone you found difficult.",
    ],
  },
  {
    id: "failure",
    title: "Failure and learning",
    questions: [
      "Tell me about a mistake you made and what happened.",
      "Describe a defect of yours that reached a customer or a late test stage.",
      "What feedback was hard to hear, and what did you change?",
    ],
  },
  {
    id: "ambiguity",
    title: "Ambiguity",
    questions: [
      "Describe a problem with no clear owner or definition. What did you do?",
      "Tell me about a decision you made without the information you wanted.",
      "Describe a time the requirements changed under you.",
    ],
  },
  {
    id: "mentoring",
    title: "Raising the bar and mentoring",
    questions: [
      "How have you made the engineers around you better?",
      "Tell me about someone you helped grow into a bigger role.",
      "Describe a quality standard you raised, and who resisted.",
    ],
  },
  {
    id: "customer",
    title: "Customer and requirements",
    questions: [
      "Tell me about a time you pushed back on a requirement.",
      "Describe a trade-off you made between what was asked for and what was needed.",
      "Tell me about a time a user or customer changed how you saw a problem.",
    ],
  },
] as const;
export type CompetencyId = (typeof COMPETENCIES)[number]["id"];

export const COMPETENCY_IDS = COMPETENCIES.map((c) => c.id) as [CompetencyId, ...CompetencyId[]];
export const competencyTitle = (id: string): string => COMPETENCIES.find((c) => c.id === id)?.title ?? id;

export const SCOPES = ["component", "team", "cross-team"] as const;
export type Scope = (typeof SCOPES)[number];
export const SCOPE_TITLES: Record<Scope, string> = {
  component: "My component",
  team: "My team",
  "cross-team": "Several teams or the organisation",
};

export const PARTS = [
  { id: "situation", title: "Situation", hint: "Only the context needed to see the stakes. One or two numbers." },
  { id: "task", title: "Task", hint: "What you owned or had to decide." },
  { id: "action", title: "Action", hint: "Most of the story: your decisions, options you rejected, how you persuaded people, what was hard." },
  { id: "result", title: "Result", hint: "Measured: hours, defects, schedule, adoption. Say so if it was mixed." },
  { id: "learning", title: "Learning", hint: "What you do differently now." },
] as const;
export type PartId = (typeof PARTS)[number]["id"];

export type StoryFields = Record<PartId, string> & { title: string; scope: Scope; competencies: CompetencyId[] };

export const MAX_TITLE = 120;
export const MAX_PART = 4000;
/** A calm speaking rate, for turning words into minutes. */
const WORDS_PER_MINUTE = 140;

const words = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? [];
export const spokenSeconds = (s: Record<PartId, string>): number =>
  Math.round((PARTS.reduce((n, p) => n + words(s[p.id]).length, 0) / WORDS_PER_MINUTE) * 60);

/** Simple checks a reader could do: they point at likely problems and don't judge the story. */
export function storyHints(s: StoryFields): string[] {
  const out: string[] = [];
  const empty = PARTS.filter((p) => !s[p.id].trim()).map((p) => p.title);
  if (empty.length) out.push(`Still empty: ${empty.join(", ")}.`);
  if (!s.competencies.length) out.push("Choose at least one competency this story shows.");
  const action = words(s.action).map((w) => w.toLowerCase());
  const count = (...xs: string[]) => action.filter((w) => xs.includes(w)).length;
  const we = count("we", "our", "us");
  if (we > 0 && we >= count("i", "i'd", "i’d", "i'm", "i’m", "i've", "i’ve", "my"))
    out.push("The action says “we” at least as often as “I”. Make your own part clear.");
  if (s.result.trim() && !/\d/.test(s.result)) out.push("The result has no number. What was measured?");
  const total = spokenSeconds(s);
  if (total > 210) out.push(`About ${(total / 60).toFixed(1)} minutes spoken. Aim for 2 to 3.`);
  const lead = words(s.situation).length + words(s.task).length;
  if (action.length > 0 && lead > action.length) out.push("Situation and task are longer than the action. Aim for about 20 % against 60 %.");
  return out;
}

/** A story counts towards a competency once the parts an interviewer scores are written. */
export const isTellable = (s: StoryFields): boolean => PARTS.every((p) => p.id === "learning" || s[p.id].trim() !== "");

export type Coverage = { id: CompetencyId; title: string; stories: number; crossTeam: number };
export function coverage(stories: StoryFields[]): Coverage[] {
  const ready = stories.filter(isTellable);
  return COMPETENCIES.map((c) => {
    const mine = ready.filter((s) => s.competencies.includes(c.id));
    return { id: c.id, title: c.title, stories: mine.length, crossTeam: mine.filter((s) => s.scope === "cross-team").length };
  });
}

// ─── Practice ────────────────────────────────────────────────────────────────

export const PRACTICE_SECONDS = 180;
export const CRITERIA = [
  { id: "specificity", label: "Specific: real numbers, systems and dates, nothing hypothetical" },
  { id: "contribution", label: "My part is clear: “I” for decisions and actions" },
  { id: "scope", label: "Scope at or above the level I'm aiming for" },
  { id: "judgement", label: "Difficulty and judgement: trade-offs, rejected options, risks" },
  { id: "result", label: "Measured result, and what it led to" },
  { id: "reflection", label: "Real learning, told in 2 to 3 minutes" },
] as const;
export const MAX_POINTS = CRITERIA.length * 2;
/** The lesson's bar: 10 of 12. */
export const GOOD_POINTS = 10;

export type Question = { id: string; competency: CompetencyId; text: string };
export const QUESTIONS: Question[] = COMPETENCIES.flatMap((c) => c.questions.map((text, i) => ({ id: `${c.id}.${i + 1}`, competency: c.id, text })));
export const getQuestion = (id: string): Question | undefined => QUESTIONS.find((q) => q.id === id);

/** The next question: one asked least often so far, chosen at random; within one competency if given. */
export function pickQuestion(asked: string[], competency?: string, rand: () => number = Math.random): Question {
  const inCompetency = QUESTIONS.filter((q) => q.competency === competency);
  const pool = inCompetency.length ? inCompetency : QUESTIONS;
  const count = (q: Question) => asked.filter((id) => id === q.id).length;
  const min = Math.min(...pool.map(count));
  const least = pool.filter((q) => count(q) === min);
  return least[Math.floor(rand() * least.length)];
}
