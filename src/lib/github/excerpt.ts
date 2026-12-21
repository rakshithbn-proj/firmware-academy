import "server-only";
import { tutorSourceContext } from "@/lib/ai/prompts";
import { getSourceFile } from "./client";
import { clampRange, numberLines, splitLines, type ThreadSource } from "./source";

/**
 * Load a tutor thread's pinned excerpt (PW-18): the file at the SHA (cached in Postgres), the exact
 * lines, and the system-prompt block. Null when the range is not inside the file. Throws GitHubError.
 */
export async function loadThreadExcerpt(src: ThreadSource) {
  const lines = splitLines((await getSourceFile(src.owner, src.repo, src.sha, src.path)).content);
  const r = clampRange(lines.length, src.startLine, src.endLine);
  if (!r || r.start !== src.startLine || r.end !== src.endLine) return null;
  const excerpt = lines.slice(r.start - 1, r.end);
  return {
    lines: excerpt,
    context: tutorSourceContext({ ...src, numbered: numberLines(excerpt, r.start) }),
  };
}
