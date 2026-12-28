"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { formatClock, wordCount } from "@/lib/learning/design";
import { DiagramEditor } from "./diagram-editor";
import { saveAnswersAction, submitSessionAction } from "../actions";

const DRAFT_PREFIX = "fa-studio-"; // settings/logout-button.tsx clears this prefix on sign-out
const RETRY_MS = 10_000;
type Draft = { answers: Record<string, string>; diagram: string };

/** Work the server doesn't hold yet: written on every edit, removed once a save goes through. */
function readDraft(id: number): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(`${DRAFT_PREFIX}${id}`) ?? "null") as Draft | null;
    const valid = d && typeof d.diagram === "string" && d.answers && Object.values(d.answers).every((v) => typeof v === "string");
    return valid ? d : null;
  } catch {
    return null;
  }
}
function writeDraft(id: number, draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(`${DRAFT_PREFIX}${id}`, JSON.stringify(draft));
    else localStorage.removeItem(`${DRAFT_PREFIX}${id}`);
  } catch {
    /* storage unavailable: autosave still works while online */
  }
}

const SAVE_LABEL = { idle: "", saving: "Saving…", saved: "Saved", error: "Not saved yet. Retrying; your text is kept on this device." };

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
  const [saved, setSaved] = useState<keyof typeof SAVE_LABEL>("idle");
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<Draft>({ answers: initial, diagram: initialDiagram });

  useEffect(() => {
    // Set the clock in an effect so server and client renders match.
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const save = async () => {
    timer.current = null;
    const sent = latest.current;
    try {
      const ok = await saveAnswersAction(id, sent.answers, sent.diagram);
      if (latest.current !== sent) return; // newer text has its own save scheduled
      if (ok) writeDraft(id, null);
      setSaved(ok ? "saved" : "error");
    } catch {
      setSaved("error");
      if (mounted.current && !timer.current) timer.current = setTimeout(() => void flush.current(), RETRY_MS);
    }
  };
  const flush = useRef(save);
  useEffect(() => {
    flush.current = save;
  });

  // Restore unsaved work, retry as soon as the connection returns, and save the last edits when leaving.
  useEffect(() => {
    const saveNow = () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      void flush.current();
    };
    const draft = readDraft(id);
    if (draft) {
      latest.current = draft;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore client-only draft once
      setAnswers(draft.answers);
      setDiagram(draft.diagram);
      setSaved("saving");
      timer.current = setTimeout(() => void flush.current(), 0);
    }
    window.addEventListener("online", saveNow);
    return () => {
      window.removeEventListener("online", saveNow);
      saveNow();
    };
  }, [id]);

  const end = new Date(startedAt).getTime() + durationMin * 60_000;
  const left = now === null ? durationMin * 60_000 : end - now;
  const over = left < 0;

  function update(sectionId: string, value: string) {
    latest.current = { ...latest.current, answers: { ...latest.current.answers, [sectionId]: value } };
    setAnswers(latest.current.answers);
    scheduleSave();
  }

  function updateDiagram(value: string) {
    latest.current = { ...latest.current, diagram: value };
    setDiagram(value);
    scheduleSave();
  }

  function scheduleSave() {
    writeDraft(id, latest.current);
    setSaved("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush.current(), 1500);
  }

  function submit() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    startSubmit(async () => {
      try {
        setError(null);
        await submitSessionAction(id, latest.current.answers, latest.current.diagram);
        writeDraft(id, null);
        router.refresh();
      } catch {
        writeDraft(id, latest.current);
        setError("Couldn't submit. Your answers are kept on this device; check your connection and try again.");
      }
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
          {over ? "Time's up: finish your thought and submit. " : ""}
          {SAVE_LABEL[saved]}
        </span>
        <button type="button" className="btn-primary" onClick={submit} disabled={submitting} data-testid="submit-design">
          {submitting ? "Submitting…" : "Submit"}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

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
