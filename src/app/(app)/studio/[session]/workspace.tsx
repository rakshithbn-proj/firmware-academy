"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { formatClock, wordCount } from "@/lib/learning/design";
import { DiagramEditor } from "./diagram-editor";
import { saveAnswersAction, submitSessionAction } from "../actions";

type Section = { id: string; title: string; minutes: number; prompts: string[] };

export function DesignWorkspace({
  id,
  startedAt,
  durationMin,
  sections,
  initial,
  initialDiagram,
}: {
  id: number;
  startedAt: string;
  durationMin: number;
  sections: Section[];
  initial: Record<string, string>;
  initialDiagram: string;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(initial);
  const [diagram, setDiagram] = useState(initialDiagram);
  const [now, setNow] = useState<number | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [submitting, startSubmit] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ answers, diagram });

  useEffect(() => {
    // Set the clock in an effect so server and client renders match.
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const end = new Date(startedAt).getTime() + durationMin * 60_000;
  const left = now === null ? durationMin * 60_000 : end - now;
  const over = left < 0;

  function update(sectionId: string, value: string) {
    const next = { ...latest.current.answers, [sectionId]: value };
    latest.current = { ...latest.current, answers: next };
    setAnswers(next);
    scheduleSave();
  }

  function updateDiagram(value: string) {
    latest.current = { ...latest.current, diagram: value };
    setDiagram(value);
    scheduleSave();
  }

  function scheduleSave() {
    setSaved("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      await saveAnswersAction(id, latest.current.answers, latest.current.diagram);
      setSaved("saved");
    }, 1500);
  }

  function submit() {
    if (timer.current) clearTimeout(timer.current);
    startSubmit(async () => {
      await submitSessionAction(id, latest.current.answers, latest.current.diagram);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        className={`sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 py-2 backdrop-blur lg:-mx-8 lg:px-8`}
      >
        <span className={`font-mono text-2xl font-bold tabular-nums ${over ? "text-danger" : ""}`} data-testid="timer" role="timer">
          {formatClock(left)}
        </span>
        <span className="text-xs text-muted" aria-live="polite" data-testid="save-state">
          {over ? "Time's up — finish your thought and submit. " : ""}
          {saved === "saving" ? "Saving…" : saved === "saved" ? "Saved" : ""}
        </span>
        <button type="button" className="btn-primary" onClick={submit} disabled={submitting} data-testid="submit-design">
          {submitting ? "Submitting…" : "Submit"}
        </button>
      </div>

      {sections.map((s, i) => (
        <section key={s.id} className="card flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-semibold">
              {i + 1}. {s.title}
            </h2>
            <span className="shrink-0 text-xs text-muted">~{s.minutes} min</span>
          </div>
          <ul className="list-disc pl-5 text-sm text-muted">
            {s.prompts.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <label htmlFor={`answer-${s.id}`} className="sr-only">
            {s.title}
          </label>
          <textarea
            id={`answer-${s.id}`}
            className="input min-h-40 font-mono text-sm leading-relaxed"
            value={answers[s.id] ?? ""}
            onChange={(e) => update(s.id, e.target.value)}
            placeholder="Bullet points are fine. Markdown is supported."
            data-testid={`answer-${s.id}`}
          />
          <span className="text-right text-xs text-muted">{wordCount(answers[s.id] ?? "")} words</span>
          {s.id === "architecture" && <DiagramEditor value={diagram} onChange={updateDiagram} />}
        </section>
      ))}
    </div>
  );
}
