// Idempotent curriculum upsert keyed by slug. Safe to run on every deploy.
// Accepts any drizzle instance so it can run from scripts, tests and the migrate container.
import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { shuffleChoices } from "../../learning/quiz";
import { lessons, modules, quizzes, tracks, type QuizQuestion } from "../schema";
import { curriculum as defaultCurriculum, type SeedTrack } from "./curriculum";
import { seedQuizzes as defaultQuizzes } from "./quizzes-content";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = PostgresJsDatabase<any>;

export type SeedResult = { tracks: number; modules: number; lessons: number; quizzes: number };

/** The stored form of a hand-written quiz (choices shuffled) and its content hash. */
export function prepareSeedQuiz(questions: QuizQuestion[]) {
  const prepared = questions.map(shuffleChoices);
  const hash = createHash("sha256").update(JSON.stringify(prepared)).digest("hex").slice(0, 32);
  return { questions: prepared, hash };
}

export async function seedCurriculum(
  db: AnyDb,
  curriculum: SeedTrack[] = defaultCurriculum,
  quizBank: Record<string, QuizQuestion[]> = defaultQuizzes,
): Promise<SeedResult> {
  const result: SeedResult = { tracks: 0, modules: 0, lessons: 0, quizzes: 0 };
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
          const [lessonRow] = await tx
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
            })
            .returning({ id: lessons.id });
          result.lessons++;

          // Hand-written quiz: insert a new row only when its content changed, so attempts on earlier
          // versions keep their meaning. The newest seed quiz is the lesson's "lesson check".
          const bank = quizBank[l.slug];
          if (bank?.length) {
            const { questions, hash } = prepareSeedQuiz(bank);
            const [existing] = await tx
              .select({ id: quizzes.id })
              .from(quizzes)
              .where(and(eq(quizzes.lessonId, lessonRow.id), eq(quizzes.source, "seed"), eq(quizzes.seedHash, hash)))
              .limit(1);
            if (!existing) await tx.insert(quizzes).values({ lessonId: lessonRow.id, questions, source: "seed", seedHash: hash });
            result.quizzes++;
          }
        }
      }
    }
  });
  return result;
}
