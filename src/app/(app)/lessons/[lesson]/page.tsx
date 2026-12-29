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
import { exercisesForLesson } from "@/lib/db/queries/exercises";
import { PASS_PERCENT } from "@/lib/learning/quiz";
import { searchCorpus } from "@/lib/db/queries/lessons";
import { bookmarksForLesson, notesForLesson, readingPosition } from "@/lib/db/queries/library";
import { getPlayLesson } from "@/lib/play";
import { BookmarkButton } from "./bookmark-button";
import { NotesPanel } from "./notes-panel";
import { ReadingTracker } from "./reading-tracker";
import { aiMode } from "@/lib/env";
import { searchSections } from "@/lib/learning/search";
import { generateFlashcardsAction, generateLessonContent, generateQuizAction } from "./actions";
import { CompleteToggle } from "./complete-toggle";
import { startDrillAction } from "../../interview/actions";
import { drillsForLesson } from "@/lib/learning/drill-bank";
import { LEVEL_TITLES } from "@/lib/learning/drills";

type Props = { params: Promise<{ lesson: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await getLesson((await params).lesson);
  return { title: lesson?.title ?? "Lesson" };
}

export default async function LessonPage({ params }: Props) {
  const slug = (await params).lesson;
  const lesson = await getLesson(slug);
  if (!lesson) notFound();
  // Read the saved position before this visit updates progress.
  const saved = await readingPosition(lesson.id);
  await markLessonViewed(lesson.id);
  const lessonDrills = drillsForLesson(lesson.slug);
  const [quizzes, cards, marks, lessonNotes, codeExercises] = await Promise.all([
    lessonQuizzes(lesson.id),
    cardsForLesson(lesson.id),
    bookmarksForLesson(lesson.id),
    notesForLesson(lesson.id),
    exercisesForLesson(lesson.id),
  ]);
  const completed = lesson.status === "completed";
  const play = getPlayLesson(lesson.slug);
  const mode = aiMode();
  const aiOn = mode !== "off";
  // A planned lesson with AI off: point at the closest hand-written material instead of a dead end.
  const related =
    !lesson.contentMd && !aiOn
      ? searchSections(
          (await searchCorpus()).filter((d) => d.lessonSlug !== lesson.slug),
          [lesson.title, lesson.summary, ...lesson.objectives].join(" "),
          4,
        )
      : [];

  return (
    <article>
      <PageHeader
        title={lesson.title}
        back={{
          href: `/tracks/${lesson.track.slug}`,
          label: lesson.track.title,
        }}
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
      <BookmarkButton
          slug={lesson.slug}
          lessonTitle={lesson.title}
          initialLesson={marks.some((b) => b.anchor === "")}
        />

      {play && (
        <Link href={`/lessons/${lesson.slug}/play`} className="btn-primary mb-5 w-full" data-testid="play-lesson">
          <Icon name="play" className="size-4" /> Play this lesson ({play.minutes} min)
        </Link>
      )}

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
        <div id="lesson-body">
          <Markdown className="mb-8">{lesson.contentMd}</Markdown>
          <ReadingTracker slug={lesson.slug} saved={saved && { pct: saved.scrollPct, anchor: saved.anchor }} />
        </div>
      ) : aiOn ? (
        <div className="card mb-8 flex flex-col items-center gap-3 py-8 text-center">
          <p className="font-semibold">This lesson is planned, not yet written</p>
          <p className="max-w-xs text-sm text-muted">
            Claude can write it from the objectives above. It&apos;s saved and labelled AI-written, so you only generate it once.
          </p>
          <ActionButton
            action={generateLessonContent}
            fields={{ slug: lesson.slug }}
            label="Generate lesson"
            pendingLabel="Writing lesson… (up to a minute)"
            variant="primary"
            className="w-full max-w-xs"
            testId="generate-lesson"
          />
        </div>
      ) : (
        <div className="card mb-8 flex flex-col gap-3" data-testid="planned-lesson">
          <p className="font-semibold">Planned lesson, outline only</p>
          <p className="text-sm text-muted">
            This lesson&apos;s objectives are defined but its text hasn&apos;t been written yet, and AI generation is unavailable on this
            server. See{" "}
            <Link href="/coverage" className="text-accent underline">
              curriculum coverage
            </Link>{" "}
            for what&apos;s complete.
          </p>
          {related.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold">Closest hand-written material</p>
              <ul className="flex flex-col gap-2">
                {related.map((h) => (
                  <li key={`${h.lessonSlug}#${h.anchor}`}>
                    <Link
                      href={`/lessons/${h.lessonSlug}${h.anchor ? `#${h.anchor}` : ""}`}
                      className="block rounded-xl bg-surface-2 p-3 text-sm"
                    >
                      <span className="font-medium">
                        {h.lessonTitle}
                        {h.heading ? ` › ${h.heading}` : ""}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-muted">{h.excerpt}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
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

            {aiOn ? (
              <div className="grid grid-cols-2 gap-3">
                <ActionButton
                  action={generateQuizAction}
                  fields={{ slug: lesson.slug }}
                  label={quizzes.ai ? "New AI quiz" : "AI quiz"}
                  pendingLabel="Writing quiz…"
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
            ) : (
              <p className="text-xs text-muted" data-testid="ai-actions-off">
                AI quizzes and AI flashcards need an API key. Missed lesson-check questions can still be added to your review deck.
              </p>
            )}
          </div>

          {codeExercises.length > 0 && (
            <div className="card" data-testid="lesson-exercises">
              <h2 className="mb-2 flex items-center gap-2 font-semibold">
                <Icon name="code" className="size-5 text-muted" /> Practise in code
              </h2>
              <ul className="flex flex-col">
                {codeExercises.map((e) => (
                  <li key={e.slug}>
                    <Link href={`/exercises/${e.slug}`} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                      <span>{e.title}</span>
                      <span className="text-xs text-muted">{e.difficulty === "stretch" ? "Stretch" : "Core"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {lessonDrills.length > 0 && (
            <div className="card" data-testid="lesson-drills">
              <h2 className="mb-2 flex items-center gap-2 font-semibold">
                <Icon name="target" className="size-5 text-muted" /> Practise in an interview drill
              </h2>
              <ul className="flex flex-col gap-3">
                {lessonDrills.map((d) => (
                  <li key={d.slug} data-testid={`lesson-drill-${d.slug}`}>
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-muted">
                      {LEVEL_TITLES[d.level]} · {d.minutes} min + follow-ups
                    </p>
                    <form action={startDrillAction} className="mt-2 flex flex-wrap gap-2">
                      <input type="hidden" name="drill" value={d.slug} />
                      <button type="submit" name="mode" value="timed" className="btn-secondary text-sm">
                        Timed
                      </button>
                      <button type="submit" name="mode" value="study" className="btn-ghost text-sm">
                        Study
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <CompleteToggle slug={lesson.slug} completed={completed} />

          <Link href={`/tutor/new?lesson=${lesson.slug}`} className="btn-secondary" data-testid="ask-tutor">
            <Icon name="chat" className="size-4" /> {aiOn ? "Ask the tutor about this lesson" : "Search your lessons (tutor offline)"}
          </Link>

          {lesson.contentSource === "ai" && aiOn && (
            <ActionButton
              action={generateLessonContent}
              fields={{ slug: lesson.slug, regenerate: "1" }}
              label="Regenerate lesson"
              pendingLabel="Rewriting…"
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

      <NotesPanel
        slug={lesson.slug}
        initial={lessonNotes.map((n) => ({
          id: n.id,
          body: n.body,
          updatedAt: n.updatedAt.toISOString(),
        }))}
      />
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
        <span className="text-xs">· {count} Qs</span>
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
