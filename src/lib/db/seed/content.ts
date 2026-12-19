// Loads hand-written lesson bodies from content/lessons/<slug>.md (plain markdown: no escaping).
// Runs only in Node contexts that seed the database (scripts, tests, the migrate container), never in
// the Next.js app, which reads lessons from the database.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { curriculumOutline, type SeedTrack } from "./curriculum";

export function contentDir(): string {
  return process.env.CONTENT_DIR ?? path.join(process.cwd(), "content");
}

export function lessonContentPath(slug: string, dir = contentDir()): string {
  return path.join(dir, "lessons", `${slug}.md`);
}

/** Attach content/lessons/<slug>.md to each lesson that has one. Explicit contentMd wins. */
export function withContent(outline: SeedTrack[], dir = contentDir()): SeedTrack[] {
  return outline.map((t) => ({
    ...t,
    modules: t.modules.map((m) => ({
      ...m,
      lessons: m.lessons.map((l) => {
        if (l.contentMd) return l;
        const file = lessonContentPath(l.slug, dir);
        return existsSync(file) ? { ...l, contentMd: readFileSync(file, "utf8") } : l;
      }),
    })),
  }));
}

/** The full curriculum with hand-written content attached. */
export function loadCurriculum(dir = contentDir()): SeedTrack[] {
  return withContent(curriculumOutline, dir);
}
