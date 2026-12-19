import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { Icon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/ui";
import { getLesson } from "@/lib/db/queries/curriculum";
import { cardsForLesson } from "@/lib/db/queries/flashcards";
import { markLessonViewed } from "@/lib/db/queries/progress";
import { lessonQuizzes, type BestScore } from "@/lib/db/queries/quizzes";
import { PASS_PERCENT } from "@/lib/learning/quiz";
import { generateFlashcardsAction, generateLessonContent, generateQuizAction, setCompleted } from "./actions";

type Props = { params: Promise<{ lesson: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await getLesson((await params).lesson);
  return { title: lesson?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: Props) {
  const slug = (await params).lesson;
  const lesson = await getLesson(slug);
  if (!lesson) notFound();
  await markLessonViewed(lesson.id);
  const [quizzes, cards] = await Promise.all([lessonQuizzes(lesson.id), cardsForLesson(lesson.id)]);
  const completed = lesson.status === "completed";

  return (
    <article>
      <PageHeader
        title={lesson.title}
        back={{ href: `/tracks/${lesson.track.slug}`, label: lesson.track.title }}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span>{lesson.module.title}</span>
            <span aria-hidden>·</span>
            <span>{lesson.estMinutes} min</span>
            {lesson.contentSource === "ai" && <span className="chip-accent">AI-written</span>}
            {completed && <span className="chip-accent">Completed</span>}
          </span>
        }
      />

      {lesson.objectives.length > 0 && (
        <section className="card mb-5 bg-surface-2">
          <h2 className="mb-2 text-sm font-semibold">You will be able to</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {lesson.objectives.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>
      )}

      {lesson.contentMd ? (
        <Markdown className="mb-8">{lesson.contentMd}</Markdown>
      ) : (
        <div className="card mb-8 flex flex-col items-center gap-3 py-8 text-center">
          <Icon name="sparkles" className="size-10 text-accent" />
          <p className="font-semibold">This lesson hasn&apos;t been written yet</p>
          <p className="max-w-xs text-sm text-muted">Claude will write it from the objectives above. It&apos;s saved, so you only generate it once.</p>
          <ActionButton
            action={generateLessonContent}
            fields={{ slug: lesson.slug }}
            label="Generate lesson"
            pendingLabel="Writing lesson… (up to a minute)"
            icon="sparkles"
            variant="primary"
            className="w-full max-w-xs"
            testId="generate-lesson"
          />
        </div>
      )}

      {lesson.contentMd && (
        <section className="flex flex-col gap-3">
          <div className="card flex flex-col gap-3" data-testid="practice-card">
            <div>
              <h2 className="font-semibold">Check your understanding</h2>
              <p className="text-sm text-muted">
                {quizzes.check
                  ? `Score ${PASS_PERCENT}% or more on the lesson check to complete this lesson.`
                  : `Score ${PASS_PERCENT}% or more on a quiz to complete this lesson.`}
              </p>
            </div>

            {quizzes.check && (
              <QuizRow
                href={`/lessons/${lesson.slug}/quiz?q=${quizzes.check.id}`}
                title="Lesson check"
                count={quizzes.check.questions.length}
                best={quizzes.check.best}
                primary={!completed}
                testId="start-lesson-check"
              />
            )}
            {quizzes.ai && (
              <QuizRow
                href={`/lessons/${lesson.slug}/quiz?q=${quizzes.ai.id}`}
                title="AI quiz"
                count={quizzes.ai.questions.length}
                best={quizzes.ai.best}
                primary={!completed && !quizzes.check}
                testId="start-ai-quiz"
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <ActionButton
                action={generateQuizAction}
                fields={{ slug: lesson.slug }}
                label={quizzes.ai ? "New AI quiz" : "AI quiz"}
                pendingLabel="Writing quiz…"
                icon="sparkles"
                testId="generate-quiz"
              />
              <ActionButton
                action={generateFlashcardsAction}
                fields={{ slug: lesson.slug }}
                label={cards.length ? `More cards (${cards.length})` : "Make cards"}
                pendingLabel="Writing cards…"
                icon="cards"
                testId="generate-cards"
              />
            </div>
          </div>

          <form action={setCompleted}>
            <input type="hidden" name="slug" value={lesson.slug} />
            <input type="hidden" name="completed" value={completed ? "0" : "1"} />
            <button type="submit" className="btn-secondary w-full" data-testid="toggle-complete">
              <Icon name="check" className="size-4" />
              {completed ? "Mark as not done" : "Mark complete without a quiz"}
            </button>
          </form>

          <Link href={`/tutor/new?lesson=${lesson.slug}`} className="btn-secondary" data-testid="ask-tutor">
            <Icon name="chat" className="size-4" /> Ask the tutor about this lesson
          </Link>

          {lesson.contentSource === "ai" && (
            <ActionButton
              action={generateLessonContent}
              fields={{ slug: lesson.slug, regenerate: "1" }}
              label="Regenerate lesson"
              pendingLabel="Rewriting…"
              icon="sparkles"
              className="mt-1"
            />
          )}
        </section>
      )}

      <nav className="mt-8 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm" aria-label="Lesson navigation">
        {lesson.prev ? (
          <Link href={`/lessons/${lesson.prev.slug}`} className="flex min-h-11 flex-col rounded-xl p-2 hover:bg-surface-2">
            <span className="text-xs text-muted">← Previous</span>
            <span className="line-clamp-2 font-medium">{lesson.prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {lesson.next && (
          <Link href={`/lessons/${lesson.next.slug}`} className="flex min-h-11 flex-col rounded-xl p-2 text-right hover:bg-surface-2">
            <span className="text-xs text-muted">Next →</span>
            <span className="line-clamp-2 font-medium">{lesson.next.title}</span>
          </Link>
        )}
      </nav>
    </article>
  );
}

function QuizRow({
  href,
  title,
  count,
  best,
  primary,
  testId,
}: {
  href: string;
  title: string;
  count: number;
  best: BestScore | null;
  primary: boolean;
  testId: string;
}) {
  const passed = best !== null && best.percent >= PASS_PERCENT;
  return (
    <Link href={href} className={`${primary ? "btn-primary" : "btn-secondary"} justify-between`} data-testid={testId}>
      <span className="flex items-center gap-2">
        <Icon name="quiz" className="size-4" />
        {best ? `Retake ${title.toLowerCase()}` : `Start ${title.toLowerCase()}`}
        <span className="text-xs opacity-75">· {count} Qs</span>
      </span>
      {best && (
        <span className="text-xs font-semibold" data-testid={`${testId}-best`}>
          {passed ? "✓ " : ""}
          {best.score}/{best.total}
        </span>
      )}
    </Link>
  );
}
