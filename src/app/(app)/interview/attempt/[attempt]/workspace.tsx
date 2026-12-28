"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CodeEditor } from "@/components/code-editor";
import { RunResult } from "@/components/run-result";
import { CONFIDENCE_LABELS, formatClock, SCORE_LABELS } from "@/lib/learning/drills";
import { type DrillRun, runDrillCodeAction, saveDrillScoresAction, submitAnswerAction, submitFollowUpsAction } from "../../actions";

const DRAFT_PREFIX = "fa-drill-"; // settings/logout-button.tsx clears this prefix on sign-out
const draftKey = (id: number, part: string) => `${DRAFT_PREFIX}${id}-${part}`;

function readDraft(id: number, part: string): string {
  try {
    return localStorage.getItem(draftKey(id, part)) ?? "";
  } catch {
    return "";
  }
}
function writeDraft(id: number, part: string, value: string) {
  try {
    localStorage.setItem(draftKey(id, part), value);
  } catch {
    /* storage unavailable: the answer is still submitted normally */
  }
}
function clearDrafts(id: number, parts: string[]) {
  try {
    for (const p of parts) localStorage.removeItem(draftKey(id, p));
  } catch {
    /* ignore */
  }
}

/** Countdown for timed attempts, elapsed time otherwise. Starts after hydration so renders match. */
function Clock({ startedAt, limitSec, timed }: { startedAt: string; limitSec: number; timed: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = now === null ? 0 : now - new Date(startedAt).getTime();
  const left = limitSec * 1000 - elapsed;
  const over = timed && left < 0;
  return (
    <span className={`font-mono text-2xl font-bold tabular-nums ${over ? "text-danger" : ""}`} role="timer" data-testid="drill-timer">
      {timed ? formatClock(left) : formatClock(elapsed).replace("+", "")}
    </span>
  );
}

function StickyBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 border-b border-border bg-bg/95 px-4 py-2 backdrop-blur lg:-mx-8 lg:px-8">
      {children}
    </div>
  );
}

export function AnswerStep({
  id,
  startedAt,
  limitSec,
  timed,
  code: codeTask,
}: {
  id: number;
  startedAt: string;
  limitSec: number;
  timed: boolean;
  /** Present on a runnable drill (PW-30). */
  code?: { starter: string; runnerReady: boolean };
}) {
  const router = useRouter();
  const [answer, setAnswer] = useState("");
  const [code, setCode] = useState(codeTask?.starter ?? "");
  const [revision, setRevision] = useState(0);
  const latest = useRef(code); // the editor reports changes outside React's render cycle
  const [run, setRun] = useState<DrillRun | null>(null);
  const [running, startRun] = useTransition();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore client-only drafts once
    setAnswer(readDraft(id, "main"));
    const draft = readDraft(id, "code");
    if (draft) {
      latest.current = draft;
      setCode(draft);
      setRevision((n) => n + 1);
    }
  }, [id]);

  const runTests = () =>
    startRun(async () => {
      try {
        setRun(await runDrillCodeAction(id, latest.current));
      } catch {
        setRun({ ok: false, error: "Couldn't reach the server. Your code is still here." });
      }
    });

  return (
    <div className="flex flex-col gap-3">
      <StickyBar>
        <Clock startedAt={startedAt} limitSec={limitSec} timed={timed} />
        <button
          type="button"
          className="btn-primary"
          disabled={pending || running}
          data-testid="submit-answer"
          onClick={() =>
            start(async () => {
              try {
                setError(null);
                await submitAnswerAction(id, answer, codeTask ? latest.current : "");
                clearDrafts(id, ["main", "code"]);
                router.refresh();
              } catch {
                setError("Couldn't save. Your draft is kept on this device; try again.");
              }
            })
          }
        >
          {pending ? "Submitting…" : "Submit answer"}
        </button>
      </StickyBar>
      {codeTask && (
        <>
          <div className="card p-0">
            <CodeEditor
              label="Your code"
              value={code}
              revision={revision}
              onChange={(next) => {
                latest.current = next;
                setCode(next);
                writeDraft(id, "code", next);
              }}
              onRun={() => codeTask.runnerReady && !running && !pending && runTests()}
            />
          </div>
          <button
            type="button"
            className="btn-secondary"
            disabled={running || pending || !codeTask.runnerReady}
            onClick={runTests}
            data-testid="run-drill-tests"
          >
            {running ? "Running…" : "Run tests"}
          </button>
          <p className="text-xs text-muted" data-testid="drill-code-note">
            {codeTask.runnerReady
              ? "Submitting runs the tests once more. That result is half of the main score, and code that fails a test can't pass the drill."
              : "The code runner isn't configured on this server, so this attempt is scored by you alone."}
          </p>
          {run && !run.ok && (
            <p role="alert" className="text-sm text-danger">
              {run.error}
            </p>
          )}
          {run?.ok && <RunResult result={run.result} />}
        </>
      )}
      <label className="text-sm font-semibold" htmlFor="drill-answer">
        {codeTask ? "Your explanation" : "Your answer"}
      </label>
      <textarea
        id="drill-answer"
        className={`${codeTask ? "min-h-40" : "min-h-72"} w-full rounded-xl border border-border bg-surface p-3 text-sm`}
        placeholder={
          codeTask
            ? "What you would say while coding: choices, complexity, limits, how you would test it."
            : "Answer as you would out loud: structure first, then detail. Code and numbers welcome."
        }
        value={answer}
        onChange={(e) => {
          setAnswer(e.target.value);
          writeDraft(id, "main", e.target.value);
        }}
        data-testid="drill-answer"
      />
      <p className="text-xs text-muted">Two follow-up questions appear after you submit. {timed ? "The clock includes them." : ""}</p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function FollowUpStep({
  id,
  startedAt,
  limitSec,
  timed,
  followUps,
}: {
  id: number;
  startedAt: string;
  limitSec: number;
  timed: boolean;
  followUps: { id: string; question: string }[];
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [confidence, setConfidence] = useState(-1);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore client-only drafts once
    setAnswers(Object.fromEntries(followUps.map((f) => [f.id, readDraft(id, f.id)])));
  }, [id, followUps]);

  return (
    <div className="flex flex-col gap-4">
      <StickyBar>
        <Clock startedAt={startedAt} limitSec={limitSec} timed={timed} />
        <span className="text-xs text-muted">Follow-ups</span>
      </StickyBar>
      {followUps.map((f, i) => (
        <div key={f.id} className="flex flex-col gap-2">
          <label className="text-sm font-semibold" htmlFor={`fu-${f.id}`}>
            Follow-up {i + 1}: {f.question}
          </label>
          <textarea
            id={`fu-${f.id}`}
            className="min-h-32 w-full rounded-xl border border-border bg-surface p-3 text-sm"
            value={answers[f.id] ?? ""}
            onChange={(e) => {
              setAnswers((a) => ({ ...a, [f.id]: e.target.value }));
              writeDraft(id, f.id, e.target.value);
            }}
            data-testid={`follow-up-answer-${i}`}
          />
        </div>
      ))}
      <fieldset className="card">
        <legend className="sr-only">Confidence</legend>
        <p className="text-sm font-semibold">Before you see the reference: would this answer pass the round?</p>
        <p className="text-xs text-muted">Overconfidence lowers your readiness score; honest doubt does not.</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {CONFIDENCE_LABELS.map((label, c) => (
            <button
              key={label}
              type="button"
              aria-pressed={confidence === c}
              onClick={() => setConfidence(c)}
              className={`min-h-11 rounded-lg border text-sm ${confidence === c ? "border-accent bg-accent/10 font-semibold text-accent" : "border-border"}`}
              data-testid={`drill-confidence-${c}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        className="btn-primary"
        disabled={pending || confidence < 0}
        data-testid="submit-follow-ups"
        onClick={() =>
          start(async () => {
            try {
              setError(null);
              await submitFollowUpsAction(id, answers, confidence);
              clearDrafts(
                id,
                followUps.map((f) => f.id),
              );
              router.refresh();
            } catch {
              setError("Couldn't save. Your drafts are kept on this device; try again.");
            }
          })
        }
      >
        {pending ? "Submitting…" : "Submit and see the reference"}
      </button>
    </div>
  );
}

type Item = { id: string; label: string; critical?: boolean };

function ScoreRow({
  item,
  value,
  suggested,
  onChange,
}: {
  item: Item;
  value: number | undefined;
  suggested?: number;
  onChange: (v: number) => void;
}) {
  return (
    <fieldset className="rounded-xl bg-surface-2 p-3">
      <legend className="sr-only">{item.label}</legend>
      <p className="text-sm">
        {item.critical && <span className="chip mr-2 text-danger">Critical</span>}
        {item.label}
      </p>
      {suggested !== undefined && (
        <p className="mt-1 text-xs text-muted" data-testid="ai-suggested">
          AI suggests: {SCORE_LABELS[suggested]}
        </p>
      )}
      <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label={item.label}>
        {SCORE_LABELS.map((label, v) => (
          <label
            key={label}
            className={`choice relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm ${
              value === v ? "border-accent bg-accent/10 font-semibold text-accent" : "border-border"
            }`}
          >
            <input type="radio" className="sr-only" name={item.id} value={v} checked={value === v} onChange={() => onChange(v)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function DrillSelfScore({
  id,
  rubric,
  followUps,
  initialSelf,
  initialFollowUps,
  suggestedSelf,
  suggestedFollowUps,
}: {
  id: number;
  rubric: Item[];
  followUps: Item[];
  initialSelf: Record<string, number>;
  initialFollowUps: Record<string, number>;
  /** AI suggestions (PW-21): shown per row and applied only when the learner asks. */
  suggestedSelf?: Record<string, number>;
  suggestedFollowUps?: Record<string, number>;
}) {
  const router = useRouter();
  const [self, setSelf] = useState(initialSelf);
  const [fu, setFu] = useState(initialFollowUps);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ text: string; failed?: boolean } | null>(null);
  const done = rubric.filter((r) => self[r.id] !== undefined).length + followUps.filter((f) => fu[f.id] !== undefined).length;
  const total = rubric.length + followUps.length;

  return (
    <form
      className="flex flex-col gap-3"
      data-testid="drill-self-score"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          try {
            const r = await saveDrillScoresAction(id, self, fu);
            setStatus({ text: r?.overall != null ? "Scores saved." : "Saved. Rate every item to get a score." });
            router.refresh();
          } catch {
            setStatus({ text: "Couldn't save your scores. Check your connection and save again.", failed: true });
          }
        });
      }}
    >
      {suggestedSelf && (
        <button
          type="button"
          className="btn-ghost self-start text-sm"
          data-testid="apply-ai-scores"
          onClick={() => {
            setSelf((s) => ({ ...s, ...suggestedSelf }));
            setFu((s) => ({ ...s, ...suggestedFollowUps }));
          }}
        >
          Fill in the AI&apos;s suggestions (you still save)
        </button>
      )}
      <p className="text-sm font-semibold">Main answer</p>
      {rubric.map((item) => (
        <ScoreRow
          key={item.id}
          item={item}
          value={self[item.id]}
          suggested={suggestedSelf?.[item.id]}
          onChange={(v) => setSelf((s) => ({ ...s, [item.id]: v }))}
        />
      ))}
      {followUps.length > 0 && (
        <p className="mt-2 text-sm font-semibold">Follow-ups (40 % of the score)</p>
      )}
      {followUps.map((item) => (
        <ScoreRow
          key={item.id}
          item={item}
          value={fu[item.id]}
          suggested={suggestedFollowUps?.[item.id]}
          onChange={(v) => setFu((s) => ({ ...s, [item.id]: v }))}
        />
      ))}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-muted">
          {done}/{total} rated
        </span>
        <button type="submit" className="btn-primary" disabled={pending} data-testid="save-drill-scores">
          {pending ? "Saving…" : "Save scores"}
        </button>
      </div>
      {status && (
        <p role={status.failed ? "alert" : "status"} className={`text-sm ${status.failed ? "text-danger" : "text-accent"}`}>
          {status.text}
        </p>
      )}
    </form>
  );
}
