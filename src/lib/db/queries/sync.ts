import "server-only";
import { requireSession } from "@/lib/auth/session";
import { effectiveTime, type SyncEntry, type SyncResult } from "@/lib/sync";
import { db, inTransaction } from "../client";
import { clientMutations } from "../schema";
import { getLesson } from "./curriculum";
import { addNote } from "./library";
import { markLessonCompleted, markLessonIncomplete } from "./progress";
import { submitAttempt } from "./quizzes";

class Rejected extends Error {}

/**
 * Apply one replayed offline change exactly once (ADR-033). The change and the record of its id commit
 * in one transaction: a replay finds the id and does nothing, and a change that fails leaves no record,
 * so it can be retried.
 */
export async function applySyncEntry(entry: SyncEntry, now = new Date()): Promise<SyncResult> {
  await requireSession();
  const at = effectiveTime(entry.at, now);
  if (!at) return { id: entry.id, status: "rejected", error: "timestamp out of range" };
  try {
    return await inTransaction(async () => {
      const inserted = await db()
        .insert(clientMutations)
        .values({ id: entry.id, kind: entry.kind, occurredAt: at, appliedAt: now })
        .onConflictDoNothing()
        .returning({ id: clientMutations.id });
      if (inserted.length === 0) return { id: entry.id, status: "duplicate" as const };
      await apply(entry, at);
      return { id: entry.id, status: "applied" as const };
    });
  } catch (err) {
    if (err instanceof Rejected) return { id: entry.id, status: "rejected", error: err.message };
    throw err;
  }
}

async function apply(entry: SyncEntry, at: Date) {
  switch (entry.kind) {
    case "quiz": {
      const outcome = await submitAttempt(entry.quizId, entry.answers, at, entry.confidence);
      if (!outcome) throw new Rejected("quiz not found");
      return;
    }
    case "complete": {
      const lesson = await getLesson(entry.slug);
      if (!lesson) throw new Rejected("lesson not found");
      if (entry.completed) await markLessonCompleted(lesson.id, at);
      else await markLessonIncomplete(lesson.id);
      return;
    }
    case "note": {
      const lesson = await getLesson(entry.slug);
      if (!lesson) throw new Rejected("lesson not found");
      await addNote(lesson.id, entry.body, at);
      return;
    }
  }
}
