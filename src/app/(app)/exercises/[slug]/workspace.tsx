"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { CodeEditor } from "@/components/code-editor";
import { Icon } from "@/components/icons";
import { RUN_STATUS_LABEL, RunResult } from "@/components/run-result";
import { runExerciseAction, saveDraftAction, type RunOutcome } from "./actions";

const DRAFT_PREFIX = "fa-exercise-"; // settings/logout-button.tsx clears this prefix on sign-out
const RETRY_MS = 10_000;

/**
 * Code the server doesn't hold yet: written on every edit, removed once a save goes through.
 * shortcut: it wins over newer code saved from another device; compare save times if that ever happens.
 */
function readDraft(slug: string): string | null {
  try {
    return localStorage.getItem(DRAFT_PREFIX + slug);
  } catch {
    return null;
  }
}
function writeDraft(slug: string, code: string | null) {
  try {
    if (code === null) localStorage.removeItem(DRAFT_PREFIX + slug);
    else localStorage.setItem(DRAFT_PREFIX + slug, code);
  } catch {
    /* storage unavailable: autosave still works while online */
  }
}

type Recent = { id: number; status: string; passed: number; total: number; at: string };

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

  const edit = (next: string) => {
    latest.current = next;
    setCode(next);
    writeDraft(slug, next === savedCode ? null : next);
  };
  const markSaved = useCallback(
    (sent: string) => {
      setSavedCode(sent);
      if (latest.current === sent) writeDraft(slug, null); // newer code has its own save coming
    },
    [slug],
  );

  // Restore code that never reached the server; the autosave below then sends it.
  useEffect(() => {
    const draft = readDraft(slug);
    if (draft === null) return;
    if (draft === latest.current) return writeDraft(slug, null); // the server has it after all
    latest.current = draft;
    setCode(draft);
    setRevision((n) => n + 1);
  }, [slug]);

  // Autosave drafts a couple of seconds after typing stops, and keep trying while the connection is down.
  useEffect(() => {
    if (code === savedCode) return;
    let left = false;
    let timer = setTimeout(function save() {
      saveDraftAction(slug, code).then(
        () => markSaved(code),
        () => {
          if (!left) timer = setTimeout(save, RETRY_MS);
        },
      );
    }, 2000);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [code, savedCode, slug, markSaved]);

  const run = () => {
    const sent = latest.current;
    start(async () => {
      try {
        setResult(await runExerciseAction(slug, sent, sanitize)); // also saves the draft
        markSaved(sent);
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
          onChange={edit}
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
              edit(starter);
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
      {result?.ok && <RunResult result={result} note={result.firstPass ? " · +30 XP" : undefined} />}

      <div className="card text-sm">
        <div className="flex items-center justify-between">
          <span className="font-semibold">Hints</span>
          <button
            type="button"
            className="btn-ghost px-2 text-xs"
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
              className="btn-ghost px-2 text-xs"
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
                {RUN_STATUS_LABEL[r.status] ?? r.status}
                {r.total ? ` (${r.passed}/${r.total})` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
