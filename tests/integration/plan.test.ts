import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getDrillAttempt, saveDrillScores, startDrillAttempt, submitFollowUps, submitMainAnswer } from "@/lib/db/queries/interview";
import { activePlan, planView, startPlan } from "@/lib/db/queries/plan";
import { getLesson } from "@/lib/db/queries/curriculum";
import { markLessonCompleted } from "@/lib/db/queries/progress";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const DAY = 86_400_000;

async function scoredDrill(slug: string, value: number, now: Date) {
  const id = (await startDrillAttempt(slug, "timed", null, now))!;
  await submitMainAnswer(id, "answer", now);
  await submitFollowUps(id, {}, 1, now);
  const a = (await getDrillAttempt(id))!;
  await saveDrillScores(id, Object.fromEntries(a.drill.rubric.map((r) => [r.id, value])), Object.fromEntries(a.followUpIds.map((f) => [f, value])));
}

describe("90-day plan", () => {
  it("has no plan until started, then tracks day, week and item completion", async () => {
    expect(await planView()).toBeNull();
    const start = new Date("2026-03-02T09:00:00Z");
    await startPlan("safety-critical", start);
    expect((await activePlan())!.startedOn).toBe("2026-03-02");

    const lesson = (await getLesson("integer-types-and-promotion"))!;
    await markLessonCompleted(lesson.id, start);
    await scoredDrill("register-field-macros", 2, start);

    const v = (await planView(new Date(start.getTime() + 2 * DAY)))!;
    expect(v.day).toBe(3);
    expect(v.week).toBe(1);
    expect(v.provisional).toBe(true);
    const w1 = v.weeks[0];
    expect(w1.items.find((i) => i.kind === "lesson" && i.slug === "integer-types-and-promotion")!.done).toBe(true);
    const drill = w1.items.find((i) => i.kind === "drill" && i.slug === "register-field-macros")!;
    expect(drill.done).toBe(true);
    expect(drill.detail).toBe("best timed 100%");
    expect((await activePlan())!.depthOrder).toBeNull(); // not frozen before week 5
  });

  it("counts work from the first minutes of the start day, which begins at midnight in India", async () => {
    const start = new Date("2026-03-01T18:35:00Z"); // 00:05 on 2 March in India
    await startPlan("safety-critical", start);
    await scoredDrill("register-field-macros", 2, start);
    const v = (await planView(start))!;
    expect(v.day).toBe(1);
    expect(v.weeks[0].items.find((i) => i.kind === "drill" && i.slug === "register-field-macros")!.done).toBe(true);
    expect((await planView(new Date("2026-03-02T18:35:00Z")))!.day).toBe(2);
  });

  it("freezes the depth order from readiness when week 5 starts", async () => {
    const start = new Date("2026-03-02T09:00:00Z");
    await startPlan("safety-critical", start);
    const week5 = new Date(start.getTime() + 28 * DAY);
    // Strong in real-time scheduling, nothing in safety: safety should come first for this role.
    for (const s of ["rm-response-time", "blocking-ceiling", "multicore-interference"]) await scoredDrill(s, 2, week5);
    const v = (await planView(week5))!;
    expect(v.week).toBe(5);
    expect(v.provisional).toBe(false);
    expect(v.weeks[4].key).toBe("safety");
    const frozen = (await activePlan())!.depthOrder!;
    expect(frozen[0]).toBe("safety");
    expect(frozen.indexOf("real-time")).toBeGreaterThan(frozen.indexOf("safety"));

    // Later evidence does not reshuffle a frozen plan.
    for (const s of ["fmea-review", "dal-assignment", "asil-decomposition"]) await scoredDrill(s, 2, week5);
    expect((await planView(new Date(week5.getTime() + DAY)))!.weeks[4].key).toBe("safety");
  });
});
