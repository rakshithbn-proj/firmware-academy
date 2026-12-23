import "server-only";
import { asc, eq } from "drizzle-orm";
import { requireSession } from "@/lib/auth/session";
import { buildExport, type ExportDocument } from "@/lib/learning/export";
import { db } from "../client";
import * as s from "../schema";

/** Everything the learner created, read from one snapshot so the sections agree with each other. */
export async function exportLearnerData(now = new Date()): Promise<ExportDocument> {
  await requireSession();
  const rows = await db().transaction(
    async (tx) => ({
      lessons: await tx.select({ id: s.lessons.id, slug: s.lessons.slug }).from(s.lessons),
      exercises: await tx.select({ id: s.exercises.id, slug: s.exercises.slug }).from(s.exercises),
      lessonProgress: await tx.select().from(s.lessonProgress).orderBy(asc(s.lessonProgress.lessonId)),
      lessonViews: await tx.select().from(s.lessonViews).orderBy(asc(s.lessonViews.id)),
      activityDays: await tx.select().from(s.activityDays).orderBy(asc(s.activityDays.day)),
      quizAttempts: await tx
        .select({
          attempt: s.quizAttempts,
          quiz: { lessonId: s.quizzes.lessonId, source: s.quizzes.source, seedHash: s.quizzes.seedHash, questions: s.quizzes.questions },
        })
        .from(s.quizAttempts)
        .innerJoin(s.quizzes, eq(s.quizAttempts.quizId, s.quizzes.id))
        .orderBy(asc(s.quizAttempts.id)),
      flashcards: await tx.select().from(s.flashcards).orderBy(asc(s.flashcards.id)),
      chatThreads: await tx.select().from(s.chatThreads).orderBy(asc(s.chatThreads.id)),
      chatMessages: await tx.select().from(s.chatMessages).orderBy(asc(s.chatMessages.id)),
      notes: await tx.select().from(s.notes).orderBy(asc(s.notes.id)),
      bookmarks: await tx.select().from(s.bookmarks).orderBy(asc(s.bookmarks.id)),
      exerciseSubmissions: await tx.select().from(s.exerciseSubmissions).orderBy(asc(s.exerciseSubmissions.id)),
      exerciseDrafts: await tx.select().from(s.exerciseDrafts).orderBy(asc(s.exerciseDrafts.exerciseId)),
      designSessions: await tx.select().from(s.designSessions).orderBy(asc(s.designSessions.id)),
      interviewSimulations: await tx.select().from(s.interviewSimulations).orderBy(asc(s.interviewSimulations.id)),
      drillAttempts: await tx.select().from(s.drillAttempts).orderBy(asc(s.drillAttempts.id)),
      stories: await tx.select().from(s.stories).orderBy(asc(s.stories.id)),
      storyPractice: await tx.select().from(s.storyPractice).orderBy(asc(s.storyPractice.id)),
      studyPlans: await tx.select().from(s.studyPlans).orderBy(asc(s.studyPlans.id)),
      savedRepos: await tx
        .select({ owner: s.savedRepos.owner, repo: s.savedRepos.repo, sha: s.savedRepos.sha })
        .from(s.savedRepos)
        .orderBy(asc(s.savedRepos.id)),
      sourceLessons: await tx.select().from(s.sourceLessons).orderBy(asc(s.sourceLessons.id)),
    }),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  return buildExport(rows, now);
}
