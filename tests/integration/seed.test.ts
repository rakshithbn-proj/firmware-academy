import { count, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { lessons, quizzes, tracks } from "@/lib/db/schema";
import { curriculum } from "@/lib/db/seed/curriculum";
import { seedQuizzes } from "@/lib/db/seed/quizzes-content";
import { seedCurriculum } from "@/lib/db/seed/seed";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);

describe("curriculum seed", () => {
  beforeEach(freshDb);

  it("inserts every track, module and lesson", async () => {
    const db = await freshDb();
    const [{ n }] = await db.select({ n: count() }).from(lessons);
    expect(n).toBe(curriculum.flatMap((t) => t.modules.flatMap((m) => m.lessons)).length);
  });

  it("is idempotent", async () => {
    const db = await freshDb();
    await seedCurriculum(db);
    await seedCurriculum(db);
    const [{ n }] = await db.select({ n: count() }).from(tracks);
    expect(n).toBe(curriculum.length);
  });

  it("never overwrites AI-generated lesson content", async () => {
    const db = await freshDb();
    await db.update(lessons).set({ contentMd: "## AI text", contentSource: "ai" }).where(eq(lessons.slug, "spi"));
    await seedCurriculum(db);
    const [row] = await db.select().from(lessons).where(eq(lessons.slug, "spi"));
    expect(row.contentMd).toBe("## AI text");
    expect(row.contentSource).toBe("ai");
  });

  it("refreshes hand-written content and drops seed content that was removed", async () => {
    const db = await freshDb();
    await db.update(lessons).set({ contentMd: "stale" }).where(eq(lessons.slug, "uart-basics"));
    await seedCurriculum(db);
    const [uart] = await db.select().from(lessons).where(eq(lessons.slug, "uart-basics"));
    expect(uart.contentMd).toContain("UART");

    const modified = structuredClone(curriculum);
    const l = modified.flatMap((t) => t.modules.flatMap((m) => m.lessons)).find((x) => x.slug === "uart-basics")!;
    delete l.contentMd;
    await seedCurriculum(db, modified);
    const [after] = await db.select().from(lessons).where(eq(lessons.slug, "uart-basics"));
    expect(after.contentMd).toBeNull();
    expect(after.contentSource).toBe("none");
  });

  it("seeds one lesson-check quiz per bank and does not duplicate on re-seed", async () => {
    const db = await freshDb();
    await seedCurriculum(db);
    const rows = await db.select().from(quizzes);
    expect(rows.length).toBe(Object.keys(seedQuizzes).length);
    expect(rows.every((r) => r.source === "seed" && r.seedHash)).toBe(true);
  });

  it("a changed hand-written quiz becomes a new version; old attempts keep their quiz", async () => {
    const db = await freshDb();
    const bank = structuredClone(seedQuizzes);
    bank["uart-basics"][0].question += " (revised)";
    await seedCurriculum(db, undefined, bank);
    const [uart] = await db.select().from(lessons).where(eq(lessons.slug, "uart-basics"));
    const versions = await db.select().from(quizzes).where(eq(quizzes.lessonId, uart.id));
    expect(versions.length).toBe(2);
    expect(new Set(versions.map((v) => v.seedHash)).size).toBe(2);
  });
});
