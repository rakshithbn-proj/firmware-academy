import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RunnerUnavailableError } from "@/lib/db/queries/exercises";
import {
  answerEvidence,
  attemptEvidence,
  drillHistory,
  getDrillAttempt,
  getSimulation,
  recentSimulations,
  saveDrillScores,
  startDrillAttempt,
  startSimulation,
  startSimulationRound,
  submitFollowUps,
  submitMainAnswer,
  testDrillAttempt,
  tryDrillCode,
} from "@/lib/db/queries/interview";
import { resetEnvCache } from "@/lib/env";
import { activitySummary } from "@/lib/db/queries/progress";
import { getQuiz, quizForLesson, submitAttempt } from "@/lib/db/queries/quizzes";
import { getLesson } from "@/lib/db/queries/curriculum";
import { drills } from "@/lib/learning/drill-bank";
import { readinessReport, getRole, SIMULATION_SIZE } from "@/lib/learning/readiness";
import { XP } from "@/lib/learning/streak";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const all = (ids: string[], v: number) => Object.fromEntries(ids.map((id) => [id, v]));

describe("drill attempts", () => {
  it("rejects unknown drills", async () => {
    expect(await startDrillAttempt("nope", "timed")).toBeNull();
  });

  it("runs answer → follow-ups → review, awards XP once, and freezes a score when fully rated", async () => {
    const id = (await startDrillAttempt("rm-response-time", "timed"))!;
    let a = (await getDrillAttempt(id))!;
    expect(a.status).toBe("answering");
    expect(a.followUps).toHaveLength(2);
    expect(a.limitSec).toBe((a.drill.minutes + 6) * 60);

    // Scores cannot be saved before the review, and follow-ups cannot be skipped to.
    expect(await saveDrillScores(id, {}, {})).toBeNull();
    expect(await submitFollowUps(id, {}, 2)).toBe(false);

    await submitMainAnswer(id, "U = 0.833 > 0.780, so do RTA: R = 1, 3, 10.");
    await submitMainAnswer(id, "late overwrite"); // idempotent once past the step
    a = (await getDrillAttempt(id))!;
    expect(a.status).toBe("follow_ups");
    expect(a.answer).toContain("RTA");

    const [f1, f2] = a.followUpIds;
    await submitFollowUps(id, { [f1]: "EDF: U ≤ 1", [f2]: "add jitter", bogus: "x" }, 2);
    await submitFollowUps(id, { [f1]: "changed" }, 0); // idempotent
    a = (await getDrillAttempt(id))!;
    expect(a.status).toBe("review");
    expect(a.followUpAnswers).toEqual({ [f1]: "EDF: U ≤ 1", [f2]: "add jitter" });
    expect(a.confidence).toBe(2);
    expect((await activitySummary()).todayXp).toBe(XP.drillAttempt);

    const rubricIds = a.drill.rubric.map((r) => r.id);
    const partial = await saveDrillScores(id, all(rubricIds, 2), {});
    expect(partial?.overall).toBeNull();
    expect((await getDrillAttempt(id))!.score).toBeNull();

    const full = await saveDrillScores(id, { ...all(rubricIds, 2), junk: 2 }, { [f1]: 2, [f2]: 0 });
    expect(full?.overall).toBeCloseTo(0.8);
    a = (await getDrillAttempt(id))!;
    expect(a.score).toBeCloseTo(0.8);
    expect(Object.keys(a.selfScores).sort()).toEqual([...rubricIds].sort());

    const ev = await attemptEvidence();
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ drillSlug: "rm-response-time", mode: "timed", confidence: 2 });
    expect(ev[0].score).toBeCloseTo(0.8);

    // A confident attempt that passed counts as a correct "Sure" answer for calibration.
    expect(await answerEvidence()).toEqual([expect.objectContaining({ correct: true, confidence: 2 })]);
    expect((await drillHistory())[0]).toMatchObject({ id, status: "review" });
  });

  it("study mode opens on the review with every follow-up and can never be scored", async () => {
    const id = (await startDrillAttempt("gpu-coalescing", "study"))!;
    const a = (await getDrillAttempt(id))!;
    expect(a.status).toBe("review");
    expect(a.followUps).toHaveLength(a.drill.followUps.length);
    expect(await saveDrillScores(id, all(a.drill.rubric.map((r) => r.id), 2), all(a.followUpIds, 2))).toBeNull();
    expect(await attemptEvidence()).toHaveLength(0);
  });
});

describe("runnable drills (PW-30)", () => {
  const ENV = { RUNNER_URL: "http://runner.test", RUNNER_TOKEN: "integration-runner-token" };
  let sent: { code: string; tests: string }[] = [];
  let respond: () => Response;
  beforeEach(() => {
    Object.assign(process.env, ENV);
    resetEnvCache();
    sent = [];
    respond = () => Response.json({ status: "passed", passed: 7, total: 7, output: "PASS a\n" });
    vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return respond();
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RUNNER_URL;
    delete process.env.RUNNER_TOKEN;
    resetEnvCache();
  });

  it("stores one result for the submitted code and uses it in the score", async () => {
    const id = (await startDrillAttempt("spsc-ring-buffer", "timed"))!;
    expect(await tryDrillCode(id, "draft")).toMatchObject({ status: "passed" });
    expect((await getDrillAttempt(id))!.testResult).toBeNull(); // trying stores nothing
    expect(await testDrillAttempt(id)).toBeNull(); // nothing submitted yet

    respond = () => Response.json({ status: "failed", passed: 3, total: 7, output: "FAIL b\n" });
    await submitMainAnswer(id, "one writer per index", new Date(), "submitted code");
    await testDrillAttempt(id);
    await testDrillAttempt(id); // already tested: not run again
    expect(sent.map((s) => s.code)).toEqual(["draft", "submitted code"]);
    expect(sent[1].tests).toContain("rb_put");
    expect(await tryDrillCode(id, "too late")).toBeNull();

    await submitFollowUps(id, {}, 2);
    const a = (await getDrillAttempt(id))!;
    expect(a).toMatchObject({ code: "submitted code", testResult: { status: "failed", passed: 3, total: 7 } });
    const r = await saveDrillScores(id, all(a.drill.rubric.map((x) => x.id), 2), all(a.followUpIds, 2));
    expect(r?.overall).toBe(0.65);
    expect((await attemptEvidence())[0].score).toBeCloseTo(0.65);
    expect((await drillHistory())[0].tests).toMatchObject({ status: "failed" });
  });

  it("leaves the attempt untested when the runner is down, and tests it later until it is scored", async () => {
    respond = () => new Response("", { status: 503 });
    const id = (await startDrillAttempt("fixed-block-pool", "untimed"))!;
    await submitMainAnswer(id, "", new Date(), "code");
    await expect(testDrillAttempt(id)).rejects.toThrow(RunnerUnavailableError);
    await submitFollowUps(id, {}, 1);
    respond = () => Response.json({ status: "passed", passed: 12, total: 12, output: "" });
    expect(await testDrillAttempt(id)).toMatchObject({ status: "passed" });

    const other = (await startDrillAttempt("fixed-block-pool", "untimed"))!;
    await submitMainAnswer(other, "", new Date(), "code");
    await submitFollowUps(other, {}, 1);
    const a = (await getDrillAttempt(other))!;
    await saveDrillScores(other, all(a.drill.rubric.map((x) => x.id), 1), all(a.followUpIds, 1));
    expect(await testDrillAttempt(other)).toBeNull(); // a frozen score is not changed afterwards
  });

  it("ignores code on drills that are answered in words", async () => {
    const id = (await startDrillAttempt("rm-response-time", "timed"))!;
    await submitMainAnswer(id, "words", new Date(), "int x;");
    expect((await getDrillAttempt(id))!.code).toBe("");
    expect(await testDrillAttempt(id)).toBeNull();
    expect(sent).toHaveLength(0);
  });
});

describe("mock loops", () => {
  it("creates a loop for a role, starts each round once, and reports a mean when all are scored", async () => {
    const simId = await startSimulation("safety-critical");
    let sim = (await getSimulation(simId))!;
    expect(sim.role.slug).toBe("safety-critical");
    expect(sim.rounds).toHaveLength(SIMULATION_SIZE);
    expect(sim.mean).toBeNull();

    for (const r of sim.rounds) {
      const aid = (await startSimulationRound(simId, r.drill.slug))!;
      expect(await startSimulationRound(simId, r.drill.slug)).toBe(aid); // reuses the started round
      const a = (await getDrillAttempt(aid))!;
      expect(a.mode).toBe("timed");
      expect(a.simulationId).toBe(simId);
      await submitMainAnswer(aid, "answer");
      await submitFollowUps(aid, {}, 1);
      await saveDrillScores(aid, all(a.drill.rubric.map((x) => x.id), 1), all(a.followUpIds, 1));
    }
    expect(await startSimulationRound(simId, "not-in-loop")).toBeNull();
    sim = (await getSimulation(simId))!;
    expect(sim.mean).toBeCloseTo(0.5);
    expect((await recentSimulations())[0]).toMatchObject({ id: simId, done: SIMULATION_SIZE, rounds: SIMULATION_SIZE });
  });
});

describe("quiz confidence feeds calibration", () => {
  it("stores per-question confidence and turns it into evidence", async () => {
    const lesson = (await getLesson("integer-types-and-promotion"))!;
    const quiz = (await getQuiz((await quizForLesson(lesson.id))!.id))!;
    const n = quiz.questions.length;
    const right = quiz.questions.map((q) => q.answerIndex);
    const wrong = right.map((x) => (x + 1) % 4);
    await submitAttempt(quiz.id, right, new Date(), right.map(() => 2));
    await submitAttempt(quiz.id, wrong, new Date(), [2, 0, 9]); // invalid values stored as "not given"
    await submitAttempt(quiz.id, right); // legacy path: no confidence → not evidence

    const ev = await answerEvidence();
    expect(ev.filter((e) => e.correct && e.confidence === 2)).toHaveLength(n);
    expect(ev.filter((e) => !e.correct)).toEqual([
      expect.objectContaining({ confidence: 2 }),
      expect.objectContaining({ confidence: 0 }),
    ]);

    const report = readinessReport(drills, await attemptEvidence(), ev, getRole("linux-bsp"), new Date());
    expect(report.calibration.sure).toBe(n + 1);
    expect(report.calibration.sureAccuracy).toBeCloseTo(n / (n + 1));
  });
});
