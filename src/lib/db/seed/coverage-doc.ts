import { computeCoverage, coverageMarkdown } from "../../learning/coverage";
import { loadCurriculum } from "./content";
import { seedExercises } from "./exercises-content";
import { seedQuizzes } from "./quizzes-content";

/** Build the docs/CURRICULUM.md text from the seed sources. */
export function buildCoverageDoc(): string {
  const exercisesByLesson = new Map<string, number>();
  for (const e of seedExercises) exercisesByLesson.set(e.lessonSlug, (exercisesByLesson.get(e.lessonSlug) ?? 0) + 1);
  const tracks = computeCoverage(
    loadCurriculum().map((t) => ({
      slug: t.slug,
      title: t.title,
      modules: t.modules.map((m) => ({
        slug: m.slug,
        title: m.title,
        lessons: m.lessons.map((l) => ({
          slug: l.slug,
          title: l.title,
          written: Boolean(l.contentMd),
          hasCheck: (seedQuizzes[l.slug]?.length ?? 0) > 0,
          exercises: exercisesByLesson.get(l.slug) ?? 0,
        })),
      })),
    })),
  );
  return coverageMarkdown(tracks, [{ label: "Coding exercises", value: `${seedExercises.length}` }]) + "\n";
}
