// Idempotent curriculum upsert keyed by slug. Safe to run on every deploy.
// Accepts any drizzle instance so it can run from scripts, tests and the migrate container.
import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { lessons, modules, tracks } from "../schema";
import { curriculum as defaultCurriculum, type SeedTrack } from "./curriculum";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = PostgresJsDatabase<any>;

export type SeedResult = { tracks: number; modules: number; lessons: number };

export async function seedCurriculum(db: AnyDb, curriculum: SeedTrack[] = defaultCurriculum): Promise<SeedResult> {
  const result: SeedResult = { tracks: 0, modules: 0, lessons: 0 };
  await db.transaction(async (tx) => {
    for (const [ti, t] of curriculum.entries()) {
      const [trackRow] = await tx
        .insert(tracks)
        .values({ slug: t.slug, title: t.title, description: t.description, icon: t.icon, position: ti })
        .onConflictDoUpdate({
          target: tracks.slug,
          set: { title: t.title, description: t.description, icon: t.icon, position: ti, updatedAt: new Date() },
        })
        .returning({ id: tracks.id });
      result.tracks++;

      for (const [mi, m] of t.modules.entries()) {
        const [moduleRow] = await tx
          .insert(modules)
          .values({ trackId: trackRow.id, slug: m.slug, title: m.title, summary: m.summary, position: mi })
          .onConflictDoUpdate({
            target: modules.slug,
            set: { trackId: trackRow.id, title: m.title, summary: m.summary, position: mi, updatedAt: new Date() },
          })
          .returning({ id: modules.id });
        result.modules++;

        for (const [li, l] of m.lessons.entries()) {
          const base = {
            moduleId: moduleRow.id,
            title: l.title,
            summary: l.summary,
            objectives: l.objectives,
            estMinutes: l.estMinutes ?? 15,
            position: li,
          };
          const hasSeedContent = typeof l.contentMd === "string" && l.contentMd.length > 0;
          await tx
            .insert(lessons)
            .values({
              ...base,
              slug: l.slug,
              contentMd: hasSeedContent ? l.contentMd : null,
              contentSource: hasSeedContent ? "seed" : "none",
            })
            .onConflictDoUpdate({
              target: lessons.slug,
              set: hasSeedContent
                ? // Seeded content is authoritative and refreshed on every run.
                  { ...base, contentMd: l.contentMd, contentSource: "seed", updatedAt: new Date() }
                : // Never clobber AI-generated content; drop stale seed content if it was removed.
                  {
                    ...base,
                    contentMd: sql`CASE WHEN ${lessons.contentSource} = 'seed' THEN NULL ELSE ${lessons.contentMd} END`,
                    contentSource: sql`CASE WHEN ${lessons.contentSource} = 'seed' THEN 'none'::content_source ELSE ${lessons.contentSource} END`,
                    updatedAt: new Date(),
                  },
            });
          result.lessons++;
        }
      }
    }
  });
  return result;
}
