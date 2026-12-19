"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Markdown } from "@/components/markdown";
import type { QuizQuestion } from "@/lib/db/schema";
import type { QuizResult } from "@/lib/learning/quiz";
import { submitQuizAction } from "../actions";

export function QuizRunner({ quizId, questions, lessonSlug }: { quizId: number; questions: QuizQuestion[]; lessonSlug: string }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => -1));
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [pending, startTransition] = useTransition();

  if (result) {
    return (
      <div className="card flex flex-col items-center gap-3 py-8 text-center" data-testid="quiz-result">
        <p className="text-sm text-muted">Your score</p>
        <p className="text-5xl font-bold">
          {result.score}/{result.total}
        </p>
        <p className="text-sm text-muted">{result.percent === 100 ? "Perfect! +bonus XP" : result.percent >= 60 ? "Nice work." : "Review the lesson and try again."}</p>
        <div className="mt-2 grid w-full grid-cols-2 gap-3">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setAnswers(questions.map(() => -1));
              setIndex(0);
              setRevealed(false);
              setResult(null);
            }}
          >
            Retry
          </button>
          <Link href={`/lessons/${lessonSlug}`} className="btn-primary">
            Back to lesson
          </Link>
        </div>
      </div>
    );
  }

  const q = questions[index];
  const chosen = answers[index];
  const isLast = index === questions.length - 1;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1" aria-label={`Question ${index + 1} of ${questions.length}`}>
        {questions.map((_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < index ? "bg-accent" : i === index ? "bg-accent/60" : "bg-surface-2"}`} />
        ))}
      </div>
      <div className="card">
        <p className="mb-1 text-xs text-muted">
          Question {index + 1} of {questions.length}
        </p>
        <Markdown className="font-semibold">{q.question}</Markdown>
      </div>
      <ul className="flex flex-col gap-2" role="radiogroup">
        {q.choices.map((choice, ci) => {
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
                onClick={() => setAnswers((a) => a.map((v, i) => (i === index ? ci : v)))}
                className={`flex min-h-12 w-full items-start gap-3 rounded-xl border p-3 text-left text-sm ${style}`}
              >
                <span className="mt-0.5 font-mono text-xs text-muted">{String.fromCharCode(65 + ci)}</span>
                <Markdown className="min-w-0 flex-1 text-sm">{choice}</Markdown>
              </button>
            </li>
          );
        })}
      </ul>
      {revealed && (
        <div className={`card text-sm ${chosen === q.answerIndex ? "border-accent" : "border-danger"}`} role="status">
          <p className="mb-1 font-semibold">{chosen === q.answerIndex ? "Correct" : "Not quite"}</p>
          <Markdown className="text-sm">{q.explanation}</Markdown>
        </div>
      )}
      {!revealed ? (
        <button type="button" className="btn-primary" disabled={chosen < 0} onClick={() => setRevealed(true)}>
          Check answer
        </button>
      ) : isLast ? (
        <button
          type="button"
          className="btn-primary"
          disabled={pending}
          onClick={() => startTransition(async () => setResult(await submitQuizAction(quizId, answers)))}
        >
          {pending ? "Saving…" : "See results"}
        </button>
      ) : (
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setIndex(index + 1);
            setRevealed(false);
          }}
        >
          Next question
        </button>
      )}
    </div>
  );
}
