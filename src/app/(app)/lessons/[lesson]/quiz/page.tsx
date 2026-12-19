import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/ui";
import { getLesson } from "@/lib/db/queries/curriculum";
import { bestAttempt, quizForLesson } from "@/lib/db/queries/quizzes";
import { PASS_PERCENT } from "@/lib/learning/quiz";
import { QuizRunner } from "./quiz-runner";

export const metadata: Metadata = { title: "Quiz" };

type Props = { params: Promise<{ lesson: string }>; searchParams: Promise<{ q?: string | string[] }> };

const QuizParam = z.coerce.number().int().positive().optional().catch(undefined);

export default async function QuizPage({ params, searchParams }: Props) {
  const [{ lesson: slug }, { q }] = await Promise.all([params, searchParams]);
  const lesson = await getLesson(slug);
  if (!lesson) notFound();
  const quiz = await quizForLesson(lesson.id, QuizParam.parse(Array.isArray(q) ? q[0] : q));
  if (!quiz) notFound();
  const best = await bestAttempt(quiz.id);
  const kind = quiz.source === "seed" ? "Lesson check" : "AI quiz";
  // Answers are sent to the client so feedback is instant; acceptable for a single-user study app.
  return (
    <>
      <PageHeader
        title={kind}
        subtitle={
          <>
            {lesson.title}
            {best ? ` · best ${best.score}/${best.total}` : ` · pass at ${PASS_PERCENT}%`}
          </>
        }
        back={{ href: `/lessons/${lesson.slug}`, label: "Back to lesson" }}
      />
      <QuizRunner
        quizId={quiz.id}
        questions={quiz.questions}
        lessonSlug={lesson.slug}
        lessonCompleted={lesson.status === "completed"}
        next={lesson.next}
      />
    </>
  );
}
