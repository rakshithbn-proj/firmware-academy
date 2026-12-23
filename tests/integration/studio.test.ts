import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { activitySummary } from "@/lib/db/queries/progress";
import {
  designHistory,
  getDesignSession,
  saveDesignAnswers,
  saveDesignReview,
  saveSelfScores,
  startDesignSession,
  submitDesignSession,
} from "@/lib/db/queries/studio";
import { XP } from "@/lib/learning/streak";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

describe("design sessions", () => {
  it("rejects unknown scenarios and durations", async () => {
    expect(await startDesignSession("nope", 15)).toBeNull();
    expect(await startDesignSession("fleet-ota-updates", 20)).toBeNull();
  });

  it("autosaves, submits once with XP, then accepts self-scores and a review", async () => {
    const id = (await startDesignSession("fleet-ota-updates", 15))!;
    expect(await saveDesignAnswers(id, { requirements: "signed images", production: "ignored" }, "A -> B")).toBe(true);
    let s = (await getDesignSession(id))!;
    expect(s.answers).toEqual({ requirements: "signed images" });
    expect(s.diagram).toBe("A -> B");
    expect(await saveSelfScores(id, { "requirements.0": 2 })).toBe(false); // not yet submitted

    await submitDesignSession(id, { requirements: "signed images, A/B slots", architecture: "MCUboot" }, "Cloud -> Device: MQTT");
    await submitDesignSession(id, { requirements: "changed later" }, ""); // idempotent
    s = (await getDesignSession(id))!;
    expect(s.status).toBe("submitted");
    expect(s.answers.requirements).toBe("signed images, A/B slots");
    expect(s.diagram).toBe("Cloud -> Device: MQTT");
    expect(await saveDesignAnswers(id, { requirements: "late edit" }, "late")).toBe(false);
    expect((await activitySummary()).todayXp).toBe(XP.designSession);

    const all = Object.fromEntries(s.rubric.map((r) => [r.id, 1]));
    await saveSelfScores(id, { ...all, bogus: 2 });
    s = (await getDesignSession(id))!;
    expect(s.score.percent).toBe(50);
    expect(Object.keys(s.selfScores)).not.toContain("bogus");

    await saveDesignReview(id, { summary: "ok", items: [{ id: "requirements.0", score: 2, comment: "yes" }], improvements: ["x"] });
    expect((await getDesignSession(id))!.review?.summary).toBe("ok");

    const h = await designHistory();
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ id, status: "submitted", durationMin: 15, reviewed: true });
  });
});
