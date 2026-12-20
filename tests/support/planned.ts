import { loadCurriculum } from "../../src/lib/db/seed/content";

/**
 * Slugs of lessons that are still outlines (no hand-written text), in curriculum order.
 * Tests that exercise AI generation or "planned lesson" behaviour pick from this list instead of
 * hard-coding a slug, because planned lessons keep turning into hand-written ones.
 */
export function plannedLessonSlugs(minimum = 1): string[] {
  const slugs = loadCurriculum()
    .flatMap((t) => t.modules.flatMap((m) => m.lessons))
    .filter((l) => !l.contentMd)
    .map((l) => l.slug);
  if (slugs.length < minimum) {
    throw new Error(`tests need ${minimum} planned lesson(s) but the curriculum has ${slugs.length}`);
  }
  return slugs;
}
