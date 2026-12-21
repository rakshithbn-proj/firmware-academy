"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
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
  starter,
  initialCode,
  solution,
  hints,
  runnerReady,
  recent,
}: {
  slug: string;
  starter: string;
  initialCode: string;
  solution: string;
  hints: string[];
  runnerReady: boolean;
  recent: Recent[];
}) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<RunOutcome | null>(null);
  const router = useRouter();
  const [hintCount, setHintCount] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [saved, setSaved] = useState(true);
  const [pending, start] = useTransition();
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Autosave drafts a couple of seconds after typing stops.
  useEffect(() => {
    if (code === initialCode) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveDraftAction(slug, code).then(
        () => setSaved(true),
        () => {},
      );
    }, 2000);
    return () => clearTimeout(saveTimer.current);
  }, [code, initialCode, slug]);

  const run = () =>
    start(async () => {
      try {
        setResult(await runExerciseAction(slug, code));
        setSaved(true);
        router.refresh(); // shows the new run under "Code review"
      } catch {
        setResult({ ok: false, error: "Couldn't reach the server. Your code is still here." });
      }
    });

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="Your solution">
      <div className="card p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs text-muted">
          <span className="font-mono">solution.c</span>
          <span>{saved ? "Saved" : "Editing…"}</span>
        </div>
        <label htmlFor="code" className="sr-only">
          Code editor
        </label>
        <textarea
          id="code"
          data-testid="code-editor"
          value={code}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          className="block min-h-80 w-full resize-y bg-[var(--code-bg)] p-3 font-mono text-[13px] leading-5 text-[var(--code-text)] outline-none lg:min-h-[28rem]"
          onChange={(e) => {
            setCode(e.target.value);
            setSaved(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey) {
              e.preventDefault();
              const t = e.currentTarget;
              const { selectionStart: s, selectionEnd: end } = t;
              const next = code.slice(0, s) + "    " + code.slice(end);
              setCode(next);
              setSaved(false);
              requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
            } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && runnerReady) {
              e.preventDefault();
              run();
            }
          }}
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
              setCode(starter);
              setSaved(false);
            }
          }}
        >
          Reset
        </button>
      </div>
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
