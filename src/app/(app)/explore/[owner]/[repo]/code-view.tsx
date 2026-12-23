"use client";

import Link from "next/link";
import { useState } from "react";
import { MAX_EXCERPT_LINES } from "@/lib/github/source";

/** Line-numbered source. Tap a line number to start a selection, tap another to end it. */
export function CodeView({
  lines,
  newLessonBase,
  tutorBase,
  githubUrl,
  collecting = false,
}: {
  lines: string[];
  newLessonBase: string;
  tutorBase: string;
  githubUrl: string;
  /** Adding lines to a lesson that already has excerpts from other files (PW-22). */
  collecting?: boolean;
}) {
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const lo = start !== null ? Math.min(start, end ?? start) : null;
  const hi = start !== null ? Math.max(start, end ?? start) : null;
  const count = lo !== null && hi !== null ? hi - lo + 1 : 0;
  const width = String(lines.length).length;

  function tap(n: number) {
    if (start === null || end !== null) {
      setStart(n);
      setEnd(null);
    } else {
      setEnd(n);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-b border-border bg-bg/95 px-4 py-2 text-sm backdrop-blur lg:-mx-8 lg:px-8">
        {lo === null ? (
          <span className="text-muted">Tap line numbers to select a range for a lesson.</span>
        ) : (
          <>
            <span data-testid="selection">
              Lines {lo}–{hi} ({count})
            </span>
            {count > MAX_EXCERPT_LINES ? (
              <span className="text-danger">Max {MAX_EXCERPT_LINES} lines</span>
            ) : (
              <Link href={`${newLessonBase}&start=${lo}&end=${hi}`} className="btn-primary min-h-9 py-1" data-testid="make-lesson">
                {collecting ? "Add to the lesson" : "Make a lesson"}
              </Link>
            )}
            {count > 0 && count <= MAX_EXCERPT_LINES && (
              <Link href={`${tutorBase}&start=${lo}&end=${hi}`} className="btn-secondary min-h-9 py-1" data-testid="ask-tutor-lines">
                Ask the tutor
              </Link>
            )}
            <button type="button" className="btn-ghost min-h-9 py-1" onClick={() => (setStart(null), setEnd(null))}>
              Clear
            </button>
          </>
        )}
        <a href={githubUrl} target="_blank" rel="noreferrer" className="ml-auto text-xs text-muted underline">
          View on GitHub
        </a>
      </div>
      <div className="-mx-4 overflow-x-auto lg:mx-0 lg:rounded-xl lg:border lg:border-border">
        <table className="w-full border-collapse font-mono text-[12.5px] leading-5">
          <tbody>
            {lines.map((line, i) => {
              const n = i + 1;
              const sel = lo !== null && hi !== null && n >= lo && n <= hi;
              return (
                <tr key={n} id={`L${n}`} className={sel ? "bg-accent/15" : "scroll-mt-20 target:bg-accent/15"}>
                  <td className="w-0 align-top select-none">
                    <button
                      type="button"
                      onClick={() => tap(n)}
                      className="block w-full px-2 text-right text-muted tabular-nums hover:text-text"
                      style={{ minWidth: `${width + 2}ch` }}
                      aria-label={`Line ${n}`}
                      data-line={n}
                    >
                      {n}
                    </button>
                  </td>
                  <td className="pr-4 whitespace-pre">{line || " "}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
