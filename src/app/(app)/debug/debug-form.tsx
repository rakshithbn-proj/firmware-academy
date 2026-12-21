"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CRASH_SAMPLES, type CrashSampleId } from "@/lib/learning/crash-samples";
import { KIND_LABEL, lessonHref, MAX_DUMP_CHARS } from "@/lib/learning/crash-decode";
import { analyzeDumpAction, type DebugState } from "./actions";

const LIKELIHOOD: Record<string, string> = { high: "Likely", medium: "Possible", low: "Less likely" };

export function DebugForm({ aiEnabled, mock }: { aiEnabled: boolean; mock: boolean }) {
  const [state, action, pending] = useActionState<DebugState, FormData>(analyzeDumpAction, {});
  const [text, setText] = useState("");
  const { decoded, ai, titles = {} } = state;

  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" aria-label="Samples">
          <span className="text-sm text-muted">Try a sample:</span>
          {(Object.keys(CRASH_SAMPLES) as CrashSampleId[]).map((id) => (
            <button
              key={id}
              type="button"
              className="btn-ghost min-h-9 py-1 text-sm"
              data-testid={`sample-${id}`}
              onClick={() => setText(CRASH_SAMPLES[id].text)}
            >
              {CRASH_SAMPLES[id].label}
            </button>
          ))}
        </div>
        <label htmlFor="dump" className="text-sm font-medium">
          HardFault registers, kernel oops, or a log
        </label>
        <textarea
          id="dump"
          name="dump"
          className="input min-h-48 font-mono text-xs"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_DUMP_CHARS}
          spellCheck={false}
          placeholder="CFSR = 0x00008200 ... or paste the oops from dmesg"
          data-testid="dump-input"
        />
        <div className="flex flex-wrap gap-2">
          <button type="submit" name="mode" value="decode" className="btn-secondary" disabled={pending} data-testid="decode">
            {pending ? "Working…" : "Decode"}
          </button>
          {aiEnabled && (
            <button type="submit" name="mode" value="ai" className="btn-primary" disabled={pending} data-testid="decode-ai">
              {pending ? "Working…" : `Decode and analyse with AI${mock ? " (mock)" : ""}`}
            </button>
          )}
        </div>
        <p className="text-xs text-muted">Nothing you paste is saved. Decoding runs on the server without AI.</p>
        {state.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
      </form>

      {decoded && (
        <section className="card flex flex-col gap-3" data-testid="decoded">
          <h2 className="font-semibold">
            Decoded: <span data-testid="decoded-kind">{KIND_LABEL[decoded.kind]}</span>
          </h2>
          {decoded.facts.length > 0 && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              {decoded.facts.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-muted">{f.label}</dt>
                  <dd className="font-mono break-all">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <ul className="flex flex-col gap-2">
            {decoded.findings.map((f) => (
              <li key={f.id} className="rounded-lg border border-border p-3 text-sm" data-testid="finding">
                <p className="font-medium">{f.title}</p>
                <p className="text-muted">{f.detail}</p>
                {f.lesson && (
                  <Link className="text-accent underline" href={lessonHref(f.lesson)} data-testid="finding-lesson">
                    {titles[f.lesson.slug] ?? f.lesson.slug}
                    {f.lesson.heading ? ` — ${f.lesson.heading}` : ""}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {decoded.trace.length > 0 && (
            <div>
              <h3 className="text-sm font-medium">Call trace (innermost first)</h3>
              <ol className="mt-1 list-decimal pl-6 font-mono text-xs break-all" data-testid="trace">
                {decoded.trace.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {state.aiError && (
        <p role="alert" className="card text-sm text-danger" data-testid="ai-error">
          {state.aiError}
        </p>
      )}

      {ai && (
        <section className="card flex flex-col gap-3" data-testid="ai-analysis">
          <h2 className="font-semibold">
            AI analysis <span className="text-xs font-normal text-muted">AI-written: check it against the decode above</span>
          </h2>
          <p className="text-sm">{ai.summary}</p>
          <ol className="flex flex-col gap-2 text-sm">
            {ai.causes.map((c, i) => (
              <li key={i} data-testid="ai-cause">
                <span className="font-medium">{LIKELIHOOD[c.likelihood]}:</span> {c.cause}
                <span className="block text-xs text-muted">Evidence: {c.evidence}</span>
              </li>
            ))}
          </ol>
          <div>
            <h3 className="text-sm font-medium">Next steps</h3>
            <ol className="mt-1 list-decimal pl-6 text-sm">
              {ai.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
          {ai.lessons.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-sm">
              {ai.lessons.map((slug) => (
                <li key={slug}>
                  <Link className="text-accent underline" href={`/lessons/${slug}`} data-testid="ai-lesson">
                    {titles[slug] ?? slug}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
