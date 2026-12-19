import { count, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { lessons, tracks } from "@/lib/db/schema";
import { curriculum } from "@/lib/db/seed/curriculum";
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
});
