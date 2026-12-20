// System Design Studio: pure domain logic (no Next/DB imports).

export const DURATIONS = [5, 15, 45, 60] as const;
export type Duration = (typeof DURATIONS)[number];

export const SECTION_IDS = ["requirements", "architecture", "interfaces", "failure", "verification", "production"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const SECTION_TITLES: Record<SectionId, string> = {
  requirements: "Requirements and constraints",
  architecture: "Architecture",
  interfaces: "Data flow and interfaces",
  failure: "Failure modes and safety",
  verification: "Verification and test",
  production: "Production: power, performance, updates",
};

/** Which sections a session of each length covers, and roughly how many minutes each deserves. */
export const SESSION_PLANS: Record<Duration, { label: string; sections: { id: SectionId; minutes: number }[] }> = {
  5: {
    label: "Lightning sketch",
    sections: [
      { id: "requirements", minutes: 2 },
      { id: "architecture", minutes: 3 },
    ],
  },
  15: {
    label: "Phone screen",
    sections: [
      { id: "requirements", minutes: 4 },
      { id: "architecture", minutes: 7 },
      { id: "failure", minutes: 4 },
    ],
  },
  45: {
    label: "Onsite round",
    sections: [
      { id: "requirements", minutes: 7 },
      { id: "architecture", minutes: 13 },
      { id: "interfaces", minutes: 10 },
      { id: "failure", minutes: 8 },
      { id: "verification", minutes: 7 },
    ],
  },
  60: {
    label: "Full design review",
    sections: [
      { id: "requirements", minutes: 8 },
      { id: "architecture", minutes: 14 },
      { id: "interfaces", minutes: 11 },
      { id: "failure", minutes: 10 },
      { id: "verification", minutes: 8 },
      { id: "production", minutes: 9 },
    ],
  },
};

export function isDuration(n: number): n is Duration {
  return (DURATIONS as readonly number[]).includes(n);
}

export type ScenarioSection = {
  /** Guiding questions shown while designing. */
  prompts: string[];
  /** What a strong answer covers; revealed after submitting and used for self-assessment. */
  keyPoints: string[];
};

export type Scenario = {
  slug: string;
  title: string;
  /** Track slug the scenario draws on. */
  track: string;
  level: "mid" | "senior" | "staff";
  brief: string;
  /** Facts the interviewer would give if asked. */
  givens: string[];
  sections: Record<SectionId, ScenarioSection>;
};

/** Rubric items every session is also judged on, whatever its length. */
export const GENERAL_RUBRIC = [
  { id: "general.quantified", label: "Numbers: budgets and estimates are quantified (rates, sizes, latency, current, cost)" },
  { id: "general.tradeoffs", label: "Trade-offs: alternatives are named and the choice is justified" },
  { id: "general.clarity", label: "Communication: structured, prioritised, readable by a reviewer" },
] as const;

export type RubricItem = { id: string; section: SectionId | "general"; label: string };

/** Rubric for a session: the key points of the sections it covers plus the general items. */
export function rubricFor(scenario: Scenario, duration: Duration): RubricItem[] {
  const items: RubricItem[] = [];
  for (const { id } of SESSION_PLANS[duration].sections) {
    scenario.sections[id].keyPoints.forEach((label, i) => items.push({ id: `${id}.${i}`, section: id, label }));
  }
  for (const g of GENERAL_RUBRIC) items.push({ id: g.id, section: "general", label: g.label });
  return items;
}

/** 0 = missed, 1 = partly covered, 2 = fully covered. */
export const SCORE_LABELS = ["Missed", "Partly", "Covered"] as const;

export type SelfScore = { scored: number; total: number; earned: number; max: number; percent: number | null };

export function selfScore(rubric: RubricItem[], scores: Record<string, number>): SelfScore {
  let earned = 0;
  let scored = 0;
  for (const item of rubric) {
    const s = scores[item.id];
    if (s === 0 || s === 1 || s === 2) {
      earned += s;
      scored += 1;
    }
  }
  const max = rubric.length * 2;
  return { scored, total: rubric.length, earned, max, percent: scored === rubric.length && max > 0 ? Math.round((100 * earned) / max) : null };
}

/** Keep only answers for the session's sections, trimmed to a sane size. */
export const MAX_ANSWER_CHARS = 20_000;
export function cleanAnswers(duration: Duration, answers: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { id } of SESSION_PLANS[duration].sections) {
    const v = answers[id];
    if (typeof v === "string") out[id] = v.slice(0, MAX_ANSWER_CHARS);
  }
  return out;
}

export function cleanScores(rubric: RubricItem[], scores: Record<string, unknown>): Record<string, number> {
  const ids = new Set(rubric.map((r) => r.id));
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(scores)) if (ids.has(k) && (v === 0 || v === 1 || v === 2)) out[k] = v;
  return out;
}

/** Milliseconds left (negative once over time). */
export function remainingMs(startedAt: Date, duration: Duration, now = new Date()): number {
  return startedAt.getTime() + duration * 60_000 - now.getTime();
}

export function formatClock(ms: number): string {
  const sign = ms < 0 ? "+" : "";
  const total = Math.floor(Math.abs(ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${sign}${m}:${String(s).padStart(2, "0")}`;
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}
