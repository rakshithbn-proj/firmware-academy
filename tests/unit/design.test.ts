import { describe, expect, it } from "vitest";
import { loadCurriculum } from "@/lib/db/seed/content";
import {
  cleanAnswers,
  cleanScores,
  DURATIONS,
  formatClock,
  GENERAL_RUBRIC,
  remainingMs,
  rubricFor,
  SECTION_IDS,
  selfScore,
  SESSION_PLANS,
  wordCount,
} from "@/lib/learning/design";
import { getScenario, scenarios } from "@/lib/learning/design-scenarios";
import { mockDesignReview } from "@/lib/ai/mock";
import { designReviewPrompt } from "@/lib/ai/prompts";

describe("scenario content", () => {
  it("has unique slugs, real tracks, and complete sections", () => {
    const tracks = new Set(loadCurriculum().map((t) => t.slug));
    expect(new Set(scenarios.map((s) => s.slug)).size).toBe(scenarios.length);
    for (const s of scenarios) expect(tracks.has(s.track), s.slug).toBe(true);
    // Design scenarios span most tracks; debugging and maths are practised elsewhere.
    expect(new Set(scenarios.map((s) => s.track)).size).toBeGreaterThanOrEqual(7);
    for (const s of scenarios) {
      expect(s.brief.length).toBeGreaterThan(100);
      expect(s.givens.length).toBeGreaterThanOrEqual(3);
      for (const id of SECTION_IDS) {
        expect(s.sections[id].prompts.length, `${s.slug}.${id}`).toBeGreaterThanOrEqual(2);
        expect(s.sections[id].keyPoints.length, `${s.slug}.${id}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe("session plans", () => {
  it("fit their duration and grow with it", () => {
    let prev = 0;
    for (const d of DURATIONS) {
      const plan = SESSION_PLANS[d];
      expect(plan.sections.reduce((n, s) => n + s.minutes, 0)).toBe(d);
      expect(plan.sections.length).toBeGreaterThanOrEqual(prev);
      prev = plan.sections.length;
    }
    expect(SESSION_PLANS[60].sections.map((s) => s.id)).toEqual([...SECTION_IDS]);
  });

  it("builds a rubric from the covered sections plus general items", () => {
    const s = getScenario("fleet-ota-updates")!;
    const r5 = rubricFor(s, 5);
    expect(r5.filter((r) => r.section === "requirements")).toHaveLength(s.sections.requirements.keyPoints.length);
    expect(r5.some((r) => r.section === "failure")).toBe(false);
    expect(r5.slice(-GENERAL_RUBRIC.length).map((r) => r.id)).toEqual(GENERAL_RUBRIC.map((g) => g.id));
    expect(rubricFor(s, 60).length).toBeGreaterThan(r5.length);
  });
});

describe("scoring and cleaning", () => {
  const rubric = rubricFor(getScenario("battery-data-logger")!, 5);

  it("reports a percentage only when every item is rated", () => {
    const partial = selfScore(rubric, { [rubric[0].id]: 2 });
    expect(partial).toMatchObject({ scored: 1, percent: null });
    const all = Object.fromEntries(rubric.map((r, i) => [r.id, i === 0 ? 0 : 2]));
    const full = selfScore(rubric, all);
    expect(full.percent).toBe(Math.round((100 * (rubric.length - 1) * 2) / (rubric.length * 2)));
  });

  it("drops unknown sections, ids and out-of-range scores", () => {
    expect(cleanAnswers(5, { requirements: "a", failure: "b", architecture: 3 })).toEqual({ requirements: "a" });
    expect(cleanAnswers(5, { requirements: "x".repeat(30_000) }).requirements).toHaveLength(20_000);
    expect(cleanScores(rubric, { [rubric[0].id]: 1, nope: 2, [rubric[1].id]: 5 })).toEqual({ [rubric[0].id]: 1 });
  });

  it("formats the countdown and counts overtime", () => {
    const start = new Date("2026-01-01T10:00:00Z");
    expect(remainingMs(start, 15, new Date("2026-01-01T10:05:00Z"))).toBe(10 * 60_000);
    expect(formatClock(10 * 60_000 + 5_000)).toBe("10:05");
    expect(formatClock(-61_000)).toBe("+1:01");
    expect(wordCount("  two  words ")).toBe(2);
  });
});

describe("design review AI helpers", () => {
  it("prompts with every rubric id and marks blank sections", () => {
    const s = getScenario("bldc-motor-controller")!;
    const rubric = rubricFor(s, 15);
    const p = designReviewPrompt({
      title: s.title,
      brief: s.brief,
      givens: s.givens,
      durationMin: 15,
      sections: [{ title: "Requirements and constraints", answer: "" }],
      diagram: "Cloud -> Device: MQTT",
      rubric,
    });
    for (const r of rubric) expect(p).toContain(r.id);
    expect(p).toContain("(left blank)");
    expect(p).toContain("Cloud -> Device: MQTT");
  });

  it("mock review scores by amount written", () => {
    const rubric = rubricFor(getScenario("bldc-motor-controller")!, 5);
    const out = mockDesignReview(rubric, { requirements: "word ".repeat(50), architecture: "" });
    expect(out.items.find((i) => i.id === "requirements.0")!.score).toBe(2);
    expect(out.items.find((i) => i.id === "architecture.0")!.score).toBe(0);
  });
});
