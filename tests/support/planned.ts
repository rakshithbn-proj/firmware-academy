import { loadCurriculum } from "../../src/lib/db/seed/content";
import type { SeedTrack } from "../../src/lib/db/seed/curriculum";
import { seedQuizzes } from "../../src/lib/db/seed/quizzes-content";

/**
 * Hand-written lessons that the tests turn back into outline-only ("planned") lessons in the TEST
 * database, because every lesson in the real curriculum is now hand-written. No spec reads their
 * content. Any lesson added later without content is planned as well.
 */
export const PLANNED_FIXTURE_SLUGS = ["federated-vs-ima", "do-254-hardware"] as const;

const fixture = new Set<string>(PLANNED_FIXTURE_SLUGS);

/** The curriculum as the tests seed it: the fixture lessons have no hand-written content. */
export function testCurriculum(): SeedTrack[] {
  const curriculum = loadCurriculum();
  for (const lesson of curriculum.flatMap((t) => t.modules.flatMap((m) => m.lessons))) {
    if (fixture.has(lesson.slug)) delete lesson.contentMd;
  }
  return curriculum;
}

/** The lesson-check bank as the tests seed it: no hand-written check for the fixture lessons. */
export function testQuizBank(): typeof seedQuizzes {
  return Object.fromEntries(Object.entries(seedQuizzes).filter(([slug]) => !fixture.has(slug)));
}

/**
 * Slugs of lessons that are outlines (no hand-written text) in the test database, in curriculum
 * order. Tests that exercise AI generation or "planned lesson" behaviour pick from this list.
 */
export function plannedLessonSlugs(minimum = 1): string[] {
  const slugs = testCurriculum()
    .flatMap((t) => t.modules.flatMap((m) => m.lessons))
    .filter((l) => !l.contentMd)
    .map((l) => l.slug);
  if (slugs.length < minimum) {
    throw new Error(`tests need ${minimum} planned lesson(s) but the test curriculum has ${slugs.length}`);
  }
  return slugs;
}
