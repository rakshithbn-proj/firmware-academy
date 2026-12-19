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
import { latestQuiz } from "@/lib/db/queries/quizzes";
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
  const [quiz, cards] = await Promise.all([latestQuiz(lesson.id), cardsForLesson(lesson.id)]);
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
          <form action={setCompleted}>
            <input type="hidden" name="slug" value={lesson.slug} />
            <input type="hidden" name="completed" value={completed ? "0" : "1"} />
            <button type="submit" className={completed ? "btn-secondary w-full" : "btn-primary w-full"} data-testid="toggle-complete">
              <Icon name="check" className="size-4" />
              {completed ? "Mark as not done" : "Mark lesson complete"}
            </button>
          </form>

          <div className="grid grid-cols-2 gap-3">
            {quiz ? (
              <Link href={`/lessons/${lesson.slug}/quiz`} className="btn-secondary">
                <Icon name="quiz" className="size-4" /> Take quiz
              </Link>
            ) : (
              <ActionButton
                action={generateQuizAction}
                fields={{ slug: lesson.slug }}
                label="Quiz me"
                pendingLabel="Writing quiz…"
                icon="quiz"
                testId="generate-quiz"
              />
            )}
            <ActionButton
              action={generateFlashcardsAction}
              fields={{ slug: lesson.slug }}
              label={cards.length ? `More cards (${cards.length})` : "Make cards"}
              pendingLabel="Writing cards…"
              icon="cards"
              testId="generate-cards"
            />
          </div>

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
