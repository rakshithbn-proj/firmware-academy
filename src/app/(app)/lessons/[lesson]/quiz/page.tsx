import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { getLesson } from "@/lib/db/queries/curriculum";
import { bestAttempt, latestQuiz } from "@/lib/db/queries/quizzes";
import { QuizRunner } from "./quiz-runner";

export const metadata: Metadata = { title: "Quiz" };

export default async function QuizPage({ params }: { params: Promise<{ lesson: string }> }) {
  const lesson = await getLesson((await params).lesson);
  if (!lesson) notFound();
  const quiz = await latestQuiz(lesson.id);
  if (!quiz) notFound();
  const best = await bestAttempt(quiz.id);
  // Answers are sent to the client so feedback is instant; acceptable for a single-user study app.
  return (
    <>
      <PageHeader
        title="Quiz"
        subtitle={
          <>
            {lesson.title}
            {best && ` · best ${best.score}/${best.total}`}
          </>
        }
        back={{ href: `/lessons/${lesson.slug}`, label: "Back to lesson" }}
      />
      <QuizRunner quizId={quiz.id} questions={quiz.questions} lessonSlug={lesson.slug} />
    </>
  );
}
