// Idempotent curriculum upsert keyed by slug. Safe to run on every deploy.
// Accepts any drizzle instance so it can run from scripts, tests and the migrate container.
import { createHash } from "node:crypto";
import { and, eq, notExists, notInArray, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { shuffleChoices } from "../../learning/quiz";
import { exercises, lessons, modules, quizzes, tracks, type QuizQuestion } from "../schema";
import { seedExercises as defaultExercises, type SeedExercise } from "./exercises-content";
import type { SeedTrack } from "./curriculum";
import { loadCurriculum } from "./content";
import { seedQuizzes as defaultQuizzes } from "./quizzes-content";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = PostgresJsDatabase<any>;

export type SeedResult = { tracks: number; modules: number; lessons: number; quizzes: number; exercises: number; removed: number };

/** The stored form of a hand-written quiz (choices shuffled) and its content hash. */
export function prepareSeedQuiz(questions: QuizQuestion[]) {
  const prepared = questions.map(shuffleChoices);
  const hash = createHash("sha256").update(JSON.stringify(prepared)).digest("hex").slice(0, 32);
  return { questions: prepared, hash };
}

export async function seedCurriculum(
  db: AnyDb,
  curriculum: SeedTrack[] = loadCurriculum(),
  quizBank: Record<string, QuizQuestion[]> = defaultQuizzes,
  exerciseBank: SeedExercise[] = defaultExercises,
): Promise<SeedResult> {
  const result: SeedResult = { tracks: 0, modules: 0, lessons: 0, quizzes: 0, exercises: 0, removed: 0 };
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

    // Exercises: upserted by slug and attached to their lesson. Submissions and drafts are kept.
    const lessonIds = new Map((await tx.select({ id: lessons.id, slug: lessons.slug }).from(lessons)).map((l) => [l.slug, l.id]));
    for (const [i, e] of exerciseBank.entries()) {
      const values = {
        lessonId: lessonIds.get(e.lessonSlug) ?? null,
        title: e.title,
        difficulty: e.difficulty,
        language: e.language ?? "c",
        promptMd: e.promptMd,
        starter: e.starter,
        tests: e.tests,
        solution: e.solution,
        hints: e.hints,
        position: i,
      };
      await tx
        .insert(exercises)
        .values({ slug: e.slug, ...values })
        .onConflictDoUpdate({ target: exercises.slug, set: { ...values, updatedAt: new Date() } });
      result.exercises++;
    }

    // Modules and tracks that left the curriculum are removed once nothing is left inside them
    // (their lessons moved elsewhere). Lessons are never deleted here, so progress is never lost.
    const moduleSlugs = curriculum.flatMap((t) => t.modules.map((m) => m.slug));
    const trackSlugs = curriculum.map((t) => t.slug);
    const goneModules = await tx
      .delete(modules)
      .where(
        and(
          notInArray(modules.slug, moduleSlugs),
          notExists(tx.select({ x: sql`1` }).from(lessons).where(eq(lessons.moduleId, modules.id))),
        ),
      )
      .returning({ id: modules.id });
    const goneTracks = await tx
      .delete(tracks)
      .where(
        and(
          notInArray(tracks.slug, trackSlugs),
          notExists(tx.select({ x: sql`1` }).from(modules).where(eq(modules.trackId, tracks.id))),
        ),
      )
      .returning({ id: tracks.id });
    result.removed = goneModules.length + goneTracks.length;
  });
  return result;
}
