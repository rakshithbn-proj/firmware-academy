"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { Markdown } from "@/components/markdown";
import type { QuizQuestion } from "@/lib/db/schema";
import { displayOrder, isDisplayOrder, PASS_PERCENT, scoreQuiz, type DisplayOrder } from "@/lib/learning/quiz";
import { enqueue, looksOffline } from "@/lib/outbox";
import type { AttemptOutcome } from "@/lib/db/queries/quizzes";
import { addMissedToDeckAction, submitQuizAction } from "../actions";

/**
 * `pos` is the position in this attempt's shuffled order; `answers` and `confidence` are indexed by the
 * original question and hold original choice indices, so the server never sees the shuffle.
 */
type Saved = DisplayOrder & { pos: number; answers: number[]; confidence: number[]; revealed: boolean };

const CONFIDENCE = ["Guess", "Unsure", "Sure"] as const;

/** In-progress answers survive reloads and the phone killing the tab; cleared once submitted. */
const QUIZ_STORAGE_PREFIX = "fa-quiz-"; // settings/logout-button.tsx clears this prefix on sign-out
const storageKey = (quizId: number) => `${QUIZ_STORAGE_PREFIX}${quizId}`;

const validAnswers = (xs: unknown, count: number, max: number) =>
  Array.isArray(xs) && xs.length === count && xs.every((a) => Number.isInteger(a) && a >= -1 && a <= max);

function loadSaved(quizId: number, questions: QuizQuestion[]): Saved | null {
  try {
    const raw = localStorage.getItem(storageKey(quizId));
    if (!raw) return null;
    const s = JSON.parse(raw) as Saved;
    const n = questions.length;
    const valid =
      isDisplayOrder(s, questions) &&
      Number.isInteger(s.pos) &&
      s.pos >= 0 &&
      s.pos < n &&
      validAnswers(s.answers, n, 20) &&
      validAnswers(s.confidence, n, 2);
    return valid ? { order: s.order, choiceOrder: s.choiceOrder, pos: s.pos, answers: s.answers, confidence: s.confidence, revealed: Boolean(s.revealed) } : null;
  } catch {
    return null;
  }
}

export function QuizRunner({
  quizId,
  questions,
  lessonSlug,
  lessonCompleted,
  next,
}: {
  quizId: number;
  questions: QuizQuestion[];
  lessonSlug: string;
  lessonCompleted: boolean;
  next: { slug: string; title: string } | null;
}) {
  const fresh = (): Saved => ({ ...displayOrder(questions), pos: 0, answers: questions.map(() => -1), confidence: questions.map(() => -1), revealed: false });
  // Shuffling is random, so it happens after hydration (server and client would disagree otherwise).
  const [state, setState] = useState<Saved | null>(null);
  const [result, setResult] = useState<AttemptOutcome | null>(null);
  const [submitted, setSubmitted] = useState<number[] | null>(null);
  const [deckMessage, setDeckMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedOffline, setSavedOffline] = useState(false);
  const [pending, startTransition] = useTransition();

  // Restore after hydration (localStorage is client-only), or start a freshly shuffled attempt.
  useEffect(() => {
    const saved = loadSaved(quizId, questions);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore of client-only state
    setState(saved && saved.answers.some((a) => a >= 0) ? saved : fresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fresh() depends only on questions
  }, [quizId, questions]);

  useEffect(() => {
    if (!state || result) return;
    try {
      if (state.answers.some((a) => a >= 0)) localStorage.setItem(storageKey(quizId), JSON.stringify(state));
    } catch {
      /* storage full or disabled: quiz still works, just not resumable */
    }
  }, [state, result, quizId]);

  const restart = () => {
    localStorage.removeItem(storageKey(quizId));
    setState(fresh());
    setResult(null);
    setSubmitted(null);
    setDeckMessage(null);
    setSavedOffline(false);
  };

  const submit = () =>
    startTransition(async () => {
      if (!state) return;
      try {
        setError(null);
        const outcome = await submitQuizAction(quizId, state.answers, state.confidence);
        localStorage.removeItem(storageKey(quizId));
        setSubmitted(state.answers);
        setResult(outcome);
        window.scrollTo({ top: 0 });
      } catch (err) {
        // Offline: score on the device (the answer key is already on this page), queue the attempt
        // for /api/sync, and show the result now (ADR-033).
        if (looksOffline(err) && enqueue({ kind: "quiz", quizId, answers: state.answers, confidence: state.confidence })) {
          const local = scoreQuiz(questions, state.answers);
          localStorage.removeItem(storageKey(quizId));
          setSubmitted(state.answers);
          setResult({ ...local, lessonCompleted: local.passed && !lessonCompleted, missedCount: local.total - local.score });
          setSavedOffline(true);
          window.scrollTo({ top: 0 });
          return;
        }
        setError("Couldn't save your answers. Check your connection and try again.");
      }
    });

  if (result && submitted) {
    return (
      <QuizResults
        result={result}
        questions={questions}
        answers={submitted}
        lessonSlug={lessonSlug}
        completedBefore={lessonCompleted}
        next={next}
        deckMessage={deckMessage}
        savedOffline={savedOffline}
        pending={pending}
        onRetry={restart}
        onAddMissed={() =>
          startTransition(async () => {
            try {
              const { added } = await addMissedToDeckAction(quizId, submitted);
              setDeckMessage(added ? `Added ${added} card${added === 1 ? "" : "s"} to your review deck.` : "Those cards are already in your deck.");
            } catch {
              setDeckMessage("Couldn't add cards right now.");
            }
          })
        }
      />
    );
  }

  if (!state) {
    return (
      <p className="text-sm text-muted" data-testid="quiz-loading">
        Shuffling questions…
      </p>
    );
  }

  const { pos, order, choiceOrder, answers, confidence, revealed } = state;
  const qi = order[pos];
  const q = questions[qi];
  const chosen = answers[qi];
  const sure = confidence[qi];
  const isLast = pos === questions.length - 1;
  const update = (patch: (s: Saved) => Partial<Saved>) => setState((s) => (s ? { ...s, ...patch(s) } : s));
  const setChoice = (ci: number) => update((s) => ({ answers: s.answers.map((v, i) => (i === qi ? ci : v)) }));
  const setConfidence = (c: number) => update((s) => ({ confidence: s.confidence.map((v, i) => (i === qi ? c : v)) }));

  return (
    <div className="flex flex-col gap-4" data-testid="quiz-runner">
      <div className="flex gap-1" role="img" aria-label={`Question ${pos + 1} of ${questions.length}`}>
        {questions.map((_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < pos ? "bg-accent" : i === pos ? "bg-accent/60" : "bg-surface-2"}`} />
        ))}
      </div>
      <div className="card" data-testid="quiz-question" data-question={qi}>
        <p className="mb-1 text-xs text-muted" data-testid="quiz-position">
          Question {pos + 1} of {questions.length}
        </p>
        <Markdown className="font-semibold">{q.question}</Markdown>
      </div>
      <ul className="flex flex-col gap-2" role="radiogroup" aria-label="Answer choices">
        {choiceOrder[qi].map((ci, di) => {
          const choice = q.choices[ci];
          const isChosen = chosen === ci;
          const isAnswer = q.answerIndex === ci;
          let style = "border-border bg-surface";
          if (revealed && isAnswer) style = "border-accent bg-accent-soft";
          else if (revealed && isChosen) style = "border-danger bg-danger/10";
          else if (isChosen) style = "border-accent bg-accent-soft";
          return (
            <li key={ci}>
              <button
                type="button"
                role="radio"
                aria-checked={isChosen}
                disabled={revealed}
                onClick={() => setChoice(ci)}
                data-choice={ci}
                className={`flex min-h-12 w-full items-start gap-3 rounded-xl border p-3 text-left text-sm ${style}`}
              >
                <span className="mt-0.5 font-mono text-xs text-muted">{String.fromCharCode(65 + di)}</span>
                <Markdown className="min-w-0 flex-1 text-sm">{choice}</Markdown>
                {revealed && isAnswer && <Icon name="check" className="size-4 shrink-0 text-accent" />}
              </button>
            </li>
          );
        })}
      </ul>
      {!revealed && (
        <div className="flex flex-col gap-2" data-testid="confidence">
          <p className="text-xs text-muted">How sure are you? Confident wrong answers count against your readiness score.</p>
          <div className="grid grid-cols-3 gap-2">
            {CONFIDENCE.map((label, c) => (
              <button
                key={label}
                type="button"
                aria-pressed={sure === c}
                onClick={() => setConfidence(c)}
                data-testid={`confidence-${c}`}
                className={`min-h-11 rounded-lg border text-sm ${sure === c ? "border-accent bg-accent/10 font-semibold text-accent" : "border-border"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {revealed && (
        <div className={`card text-sm ${chosen === q.answerIndex ? "border-accent" : "border-danger"}`} role="status" data-testid="quiz-explanation">
          <p className="mb-1 font-semibold">
            {chosen === q.answerIndex ? "Correct" : "Not quite"}
            {sure === 2 && chosen !== q.answerIndex && <span className="ml-2 text-xs font-normal text-danger">You were sure: worth revisiting.</span>}
            {sure === 0 && chosen === q.answerIndex && <span className="ml-2 text-xs font-normal text-muted">A guess: not yet knowledge.</span>}
          </p>
          <Markdown className="text-sm">{q.explanation}</Markdown>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!revealed ? (
        <button type="button" className="btn-primary" disabled={chosen < 0 || sure < 0} onClick={() => update(() => ({ revealed: true }))}>
          Check answer
        </button>
      ) : isLast ? (
        <button type="button" className="btn-primary" disabled={pending} onClick={submit}>
          {pending ? "Saving…" : "See results"}
        </button>
      ) : (
        <button type="button" className="btn-primary" onClick={() => update((s) => ({ pos: s.pos + 1, revealed: false }))}>
          Next question
        </button>
      )}
    </div>
  );
}

function QuizResults({
  result,
  questions,
  answers,
  lessonSlug,
  completedBefore,
  next,
  deckMessage,
  savedOffline,
  pending,
  onRetry,
  onAddMissed,
}: {
  result: AttemptOutcome;
  questions: QuizQuestion[];
  answers: number[];
  lessonSlug: string;
  completedBefore: boolean;
  next: { slug: string; title: string } | null;
  deckMessage: string | null;
  savedOffline: boolean;
  pending: boolean;
  onRetry: () => void;
  onAddMissed: () => void;
}) {
  const verdict = result.percent === 100 ? "Perfect! +bonus XP" : result.passed ? "Passed." : `You need ${PASS_PERCENT}% to pass. Review and try again.`;
  return (
    <div className="flex flex-col gap-4">
      <div className="card flex flex-col items-center gap-2 py-6 text-center" data-testid="quiz-result">
        <p className="text-sm text-muted">Your score</p>
        <p className="text-5xl font-bold">
          {result.score}/{result.total}
        </p>
        <p className="text-sm text-muted">{verdict}</p>
        {result.lessonCompleted && (
          <p className="chip-accent mt-1" data-testid="lesson-completed-by-quiz">
            Lesson completed
          </p>
        )}
        {result.passed && !result.lessonCompleted && completedBefore && <p className="text-xs text-muted">Lesson already completed.</p>}
        {savedOffline && (
          <p className="mt-1 text-xs text-muted" data-testid="quiz-saved-offline">
            You are offline. This attempt is saved on this device and will sync when you reconnect.
          </p>
        )}
      </div>

      {result.missedCount > 0 && !savedOffline && (
        <div className="flex flex-col gap-2">
          <button type="button" className="btn-secondary" disabled={pending || deckMessage !== null} onClick={onAddMissed} data-testid="add-missed">
            <Icon name="cards" className="size-4" />
            Add {result.missedCount} missed question{result.missedCount === 1 ? "" : "s"} to review
          </button>
          {deckMessage && (
            <p role="status" className="text-center text-sm text-accent">
              {deckMessage}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Retry
        </button>
        {result.passed && next ? (
          <Link href={`/lessons/${next.slug}`} className="btn-primary" data-testid="next-lesson">
            Next lesson <Icon name="arrowRight" className="size-4" />
          </Link>
        ) : (
          <Link href={`/lessons/${lessonSlug}`} className="btn-primary">
            Back to lesson
          </Link>
        )}
      </div>

      <section aria-labelledby="review-heading" className="flex flex-col gap-3">
        <h2 id="review-heading" className="text-sm font-semibold text-muted">
          Review answers
        </h2>
        <ol className="flex flex-col gap-3" data-testid="answer-review">
          {questions.map((q, i) => {
            const p = result.perQuestion[i];
            return (
              <li key={i} className={`card text-sm ${p.correct ? "" : "border-danger"}`}>
                <div className="mb-2 flex items-start gap-2">
                  <span className={`mt-0.5 shrink-0 text-xs font-semibold ${p.correct ? "text-accent" : "text-danger"}`}>
                    {p.correct ? "✓" : "✗"} {i + 1}
                  </span>
                  <Markdown className="min-w-0 flex-1 font-medium">{q.question}</Markdown>
                </div>
                {!p.correct && (
                  <div className="flex gap-1 text-xs text-muted">
                    <span className="shrink-0">Your answer:</span>
                    {answers[i] >= 0 ? <Markdown className="min-w-0 text-xs text-danger">{q.choices[answers[i]]}</Markdown> : "skipped"}
                  </div>
                )}
                <div className="flex gap-1 text-xs">
                  <span className="shrink-0">Correct:</span>
                  <Markdown className="min-w-0 text-xs font-semibold">{q.choices[q.answerIndex]}</Markdown>
                </div>
                <Markdown className="mt-2 text-xs text-muted">{q.explanation}</Markdown>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
