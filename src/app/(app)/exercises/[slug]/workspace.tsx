"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CodeEditor } from "@/components/code-editor";
import { Icon } from "@/components/icons";
import { runExerciseAction, saveDraftAction, type RunOutcome } from "./actions";

type Recent = { id: number; status: string; passed: number; total: number; at: string };

const STATUS_LABEL: Record<string, string> = {
  passed: "All tests passed",
  failed: "Some tests failed",
  compile_error: "Compile error",
  runtime_error: "Crashed",
  timeout: "Timed out",
};

export function Workspace({
  slug,
  fileName,
  starter,
  initialCode,
  solution,
  hints,
  runnerReady,
  recent,
}: {
  slug: string;
  fileName: string;
  starter: string;
  initialCode: string;
  solution: string;
  hints: string[];
  runnerReady: boolean;
  recent: Recent[];
}) {
  const [code, setCode] = useState(initialCode);
  // The editor reports changes outside React's render cycle; Run always sends the latest text.
  const latest = useRef(initialCode);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<RunOutcome | null>(null);
  const [sanitize, setSanitize] = useState(false);
  const [hintCount, setHintCount] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [savedCode, setSavedCode] = useState(initialCode); // the draft the server holds
  const saved = code === savedCode;
  const [pending, start] = useTransition();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Autosave drafts a couple of seconds after typing stops.
  useEffect(() => {
    if (code === savedCode) return;
    saveTimer.current = setTimeout(() => {
      saveDraftAction(slug, code).then(
        () => setSavedCode(code),
        () => {},
      );
    }, 2000);
    return () => clearTimeout(saveTimer.current);
  }, [code, savedCode, slug]);

  const run = () => {
    const sent = latest.current;
    start(async () => {
      try {
        setResult(await runExerciseAction(slug, sent, sanitize)); // also saves the draft
        setSavedCode(sent);
      } catch {
        setResult({ ok: false, error: "Couldn't reach the server. Your code is still here." });
      }
    });
  };

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="Your solution">
      <div className="card p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs text-muted">
          <span className="font-mono">{fileName}</span>
          <span data-testid="editor-status">{saved ? "Saved" : "Editing…"}</span>
        </div>
        <CodeEditor
          label="Code editor"
          value={code}
          revision={revision}
          onChange={(next) => {
            latest.current = next;
            setCode(next);
          }}
          onRun={() => runnerReady && run()}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-primary" disabled={pending || !runnerReady} onClick={run} data-testid="run-tests">
          <Icon name="play" className="size-4" /> {pending ? "Running…" : "Run tests"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            if (confirm("Reset the editor to the starter code?")) {
              latest.current = starter;
              setCode(starter);
              setRevision((n) => n + 1);
            }
          }}
        >
          Reset
        </button>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-[var(--accent)]"
          checked={sanitize}
          onChange={(e) => setSanitize(e.target.checked)}
          data-testid="sanitize"
        />
        <span>
          Memory checks
          <span className="block text-xs text-muted">Stops at the first overflow, use-after-free or undefined behaviour (ASan, UBSan).</span>
        </span>
      </label>
      {!runnerReady && (
        <p className="text-xs text-muted" data-testid="runner-off">
          Running tests needs the isolated runner service, which isn&apos;t configured here. Your code autosaves.
        </p>
      )}

      {result && !result.ok && (
        <p role="alert" className="text-sm text-danger">
          {result.error}
        </p>
      )}
      {result?.ok && (
        <div
          className={`card text-sm ${result.status === "passed" ? "border-accent" : "border-danger"}`}
          role="status"
          data-testid="run-result"
        >
          <p className="mb-2 font-semibold">
            {STATUS_LABEL[result.status] ?? result.status}
            {result.total > 0 && ` — ${result.passed}/${result.total} checks`}
            {result.firstPass && " · +30 XP"}
          </p>
          <pre className="max-h-72 overflow-auto rounded-lg bg-surface-2 p-2 text-xs whitespace-pre-wrap">
            {result.output.split("\n").map((line, i) => (
              <span key={i} className={line.startsWith("PASS") ? "text-accent" : line.startsWith("FAIL") ? "text-danger" : ""}>
                {line}
                {"\n"}
              </span>
            ))}
          </pre>
        </div>
      )}

      <div className="card text-sm">
        <div className="flex items-center justify-between">
          <span className="font-semibold">Hints</span>
          <button
            type="button"
            className="btn-ghost min-h-9 px-2 text-xs"
            disabled={hintCount >= hints.length}
            onClick={() => setHintCount((n) => n + 1)}
            data-testid="show-hint"
          >
            {hintCount >= hints.length ? "No more hints" : `Show hint ${hintCount + 1}/${hints.length}`}
          </button>
        </div>
        {hintCount > 0 && (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
            {hints.slice(0, hintCount).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        )}
        <div className="mt-3 border-t border-border pt-3">
          {showSolution ? (
            <pre
              className="max-h-96 overflow-auto rounded-lg bg-[var(--code-bg)] p-3 text-xs text-[var(--code-text)]"
              data-testid="solution"
            >
              <code>{solution}</code>
            </pre>
          ) : (
            <button
              type="button"
              className="btn-ghost min-h-9 px-2 text-xs"
              onClick={() => confirm("Reveal the reference solution?") && setShowSolution(true)}
              data-testid="reveal-solution"
            >
              Reveal reference solution
            </button>
          )}
        </div>
      </div>

      {recent.length > 0 && (
        <div className="card text-sm">
          <p className="mb-1 font-semibold">Recent runs</p>
          <ul className="text-xs text-muted">
            {recent.map((r) => (
              <li key={r.id}>
                {new Date(r.at).toLocaleString("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} —{" "}
                {STATUS_LABEL[r.status] ?? r.status}
                {r.total ? ` (${r.passed}/${r.total})` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
