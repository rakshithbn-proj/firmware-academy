import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { analyzeDump, drillFeedback, reviewCode } from "@/lib/ai/features";
import {
  getDrillAttempt,
  saveDrillFeedback,
  saveDrillScores,
  startDrillAttempt,
  submitFollowUps,
  submitMainAnswer,
} from "@/lib/db/queries/interview";
import { aiUsage } from "@/lib/db/schema";
import { getDrill } from "@/lib/learning/drill-bank";
import { decodeDump } from "@/lib/learning/crash-decode";
import { CRASH_SAMPLES } from "@/lib/learning/crash-samples";
import { closeDb, db, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const DRILL = "misra-code-review";

describe("drill feedback (PW-21)", () => {
  it("keeps only known ids, clamps scores, and is stored beside (not instead of) the self-scores", async () => {
    const drill = getDrill(DRILL)!;
    const id = (await startDrillAttempt(DRILL, "timed", null, new Date(), () => 0))!;
    await submitMainAnswer(id, "Rule 10.4 and 17.7 violations; the cast hides a sign change.");
    await submitFollowUps(id, {}, 1);
    const a = (await getDrillAttempt(id))!;

    const fb = await drillFeedback({
      title: drill.title,
      prompt: drill.prompt,
      answer: a.answer,
      rubric: drill.rubric,
      followUps: a.followUps.map((f) => ({ ...f, answer: "" })),
    });
    expect(fb.rubric.map((r) => r.id)).toEqual(drill.rubric.map((r) => r.id));
    expect(fb.followUps.map((f) => f.id)).toEqual(a.followUpIds);
    expect(fb.followUps.every((f) => f.score === 2)).toBe(true); // the mock's 7 is clamped

    await saveDrillFeedback(id, fb);
    const after = (await getDrillAttempt(id))!;
    expect(after.feedback?.summary).toContain("AI mock mode");
    expect(after.selfScores).toEqual({});
    expect(after.score).toBeNull();

    // The learner's own scores still decide the score.
    const zero = Object.fromEntries(drill.rubric.map((r) => [r.id, 0]));
    const fu = Object.fromEntries(a.followUpIds.map((f) => [f, 0]));
    expect((await saveDrillScores(id, zero, fu))?.overall).toBe(0);
    expect((await getDrillAttempt(id))?.feedback).not.toBeNull();
  });

  it("scores a blank answer 0", async () => {
    const drill = getDrill(DRILL)!;
    const fb = await drillFeedback({ title: drill.title, prompt: drill.prompt, answer: " ", rubric: drill.rubric, followUps: [] });
    expect(fb.rubric.every((r) => r.score === 0)).toBe(true);
  });
});

describe("code review (PW-21)", () => {
  it("drops issues pointing outside the submitted code", async () => {
    const r = await reviewCode({
      title: "T",
      language: "c",
      prompt: "p",
      code: "int f(void)\n{\n  return 0;\n}",
      status: "failed",
      passed: 1,
      total: 3,
      output: "",
    });
    expect(r.issues.map((i) => i.line)).toEqual([1, null]);
  });
});

describe("debug analysis (PW-20)", () => {
  it("returns only allowed lesson slugs and records usage", async () => {
    const d = decodeDump(CRASH_SAMPLES.oops.text);
    const out = await analyzeDump({
      kind: "Linux kernel report",
      facts: d.facts,
      findings: d.findings.map((f) => f.title),
      trace: d.trace,
      dump: CRASH_SAMPLES.oops.text,
      lessons: [{ slug: "oops-analysis", title: "Oops analysis" }],
    });
    expect(out.lessons).toEqual(["oops-analysis"]);
    const rows = await db().select().from(aiUsage).where(eq(aiUsage.feature, "debug_analysis"));
    expect(rows).toHaveLength(1);
    expect(rows[0].mocked).toBe(true);
  });
});
