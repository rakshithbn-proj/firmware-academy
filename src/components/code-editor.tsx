"use client";

import { useEffect, useRef, useState } from "react";

const PLAIN_KEY = "fa-editor-plain";

/**
 * The lesson code-block palette (globals.css, highlight.js classes), so the editor matches the lessons;
 * every colour meets WCAG AA on --code-bg in both themes.
 */
function highlightSpecs(t: typeof import("@lezer/highlight").tags) {
  return [
    { tag: [t.comment, t.lineComment, t.blockComment], color: "#7c8a9e", fontStyle: "italic" },
    { tag: [t.keyword, t.controlKeyword, t.typeName, t.modifier, t.operatorKeyword], color: "#c792ea" },
    { tag: [t.string, t.character, t.special(t.string)], color: "#a5e075" },
    { tag: [t.number, t.bool, t.null, t.atom], color: "#f9a65a" },
    { tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], color: "#82aaff" },
    { tag: [t.processingInstruction, t.meta, t.standard(t.variableName)], color: "#5ccfe6" },
    { tag: [t.variableName, t.propertyName, t.operator, t.punctuation, t.bracket], color: "#e2e8f0" },
  ];
}

type Props = {
  value: string;
  /** Bump to replace the document with `value` from outside (reset). Other `value` changes are the editor's own. */
  revision: number;
  onChange: (code: string) => void;
  /** Ctrl/Cmd+Enter. */
  onRun?: () => void;
  label: string;
};

/**
 * C editor for exercises (PW-23, ADR-042): CodeMirror 6, loaded on demand, with C highlighting, line
 * numbers, bracket matching, auto-indent and undo. Until it loads, if it fails, or when the learner
 * picks "Plain text" (remembered on the device), a plain textarea does the same job.
 */
export function CodeEditor({ value, revision, onChange, onRun, label }: Props) {
  const [plain, setPlain] = useState(false);
  const [ready, setReady] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<import("@codemirror/view").EditorView | null>(null);
  // Latest callbacks for the long-lived editor instance.
  const cb = useRef({ onChange, onRun, value });
  useEffect(() => {
    cb.current = { onChange, onRun, value };
  });

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only preference, read once
      setPlain(localStorage.getItem(PLAIN_KEY) === "1");
    } catch {
      /* storage unavailable: use the rich editor */
    }
  }, []);

  useEffect(() => {
    if (plain || !host.current) return;
    let cancelled = false;
    (async () => {
      try {
        const [
          { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection },
          { EditorState },
          cmds,
          lang,
          { cpp },
          { closeBrackets, closeBracketsKeymap },
        ] = await Promise.all([
          import("@codemirror/view"),
          import("@codemirror/state"),
          import("@codemirror/commands"),
          import("@codemirror/language"),
          import("@codemirror/lang-cpp"),
          import("@codemirror/autocomplete"),
        ]);
        const { tags } = await import("@lezer/highlight");
        if (cancelled || !host.current) return;
        const v = new EditorView({
          parent: host.current,
          state: EditorState.create({
            doc: cb.current.value,
            extensions: [
              lineNumbers(),
              highlightActiveLine(),
              drawSelection(),
              cmds.history(),
              lang.indentOnInput(),
              lang.bracketMatching(),
              closeBrackets(),
              lang.syntaxHighlighting(lang.HighlightStyle.define(highlightSpecs(tags))),
              EditorState.tabSize.of(4),
              lang.indentUnit.of("    "),
              cpp(),
              keymap.of([
                { key: "Mod-Enter", run: () => (cb.current.onRun?.(), true) },
                ...closeBracketsKeymap,
                ...cmds.defaultKeymap,
                ...cmds.historyKeymap,
                cmds.indentWithTab,
              ]),
              EditorView.contentAttributes.of({
                "aria-label": label,
                tabindex: "0", // keyboard reachable as a scrollable region (axe)
                autocapitalize: "off",
                autocorrect: "off",
                spellcheck: "false",
              }),
              EditorView.updateListener.of((u) => {
                if (u.docChanged) cb.current.onChange(u.state.doc.toString());
              }),
              EditorView.theme({
                "&": { backgroundColor: "var(--code-bg)", color: "var(--code-text)", fontSize: "13px", minHeight: "20rem" },
                ".cm-content": { fontFamily: "var(--font-mono, ui-monospace, monospace)", caretColor: "var(--code-text)" },
                ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "var(--code-text)", border: "none" },
                ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "color-mix(in srgb, var(--accent) 10%, transparent)" },
                "&.cm-focused": { outline: "2px solid var(--accent)" },
                ".cm-scroller": { lineHeight: "1.25rem" },
              }),
            ],
          }),
        });
        view.current = v;
        setReady(true);
      } catch {
        if (!cancelled) setPlain(true); // fall back to the textarea if the editor can't load
      }
    })();
    return () => {
      cancelled = true;
      view.current?.destroy();
      view.current = null;
      setReady(false);
    };
  }, [plain, label]);

  // The editor owns its document. `value` lags behind fast typing (React renders later), so copying it back
  // on every change could undo keystrokes; only an explicit outside change (a new revision) is copied in.
  useEffect(() => {
    const v = view.current;
    const next = cb.current.value;
    if (v && v.state.doc.toString() !== next) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: next } });
  }, [revision]);

  const toggle = () => {
    const next = !plain;
    setPlain(next);
    try {
      localStorage.setItem(PLAIN_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  return (
    <div>
      <div className="flex justify-end border-b border-border px-3 py-1">
        <button
          type="button"
          className="btn-ghost text-xs"
          onClick={toggle}
          aria-pressed={plain}
          data-testid="editor-plain-toggle"
        >
          Plain text
        </button>
      </div>
      {plain ? (
        <>
          <label htmlFor="code" className="sr-only">
            {label}
          </label>
          <textarea
            id="code"
            data-testid="code-editor"
            value={value}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            wrap="off"
            className="block min-h-80 w-full resize-y bg-[var(--code-bg)] p-3 font-mono text-[13px] leading-5 text-[var(--code-text)] outline-accent focus-visible:outline-2 focus-visible:-outline-offset-2 lg:min-h-[28rem]"
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab" && !e.shiftKey) {
                e.preventDefault();
                const t = e.currentTarget;
                const { selectionStart: s, selectionEnd: end } = t;
                onChange(value.slice(0, s) + "    " + value.slice(end));
                requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
              } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                onRun?.();
              }
            }}
          />
        </>
      ) : (
        <div className="min-h-80 lg:min-h-[28rem]" data-testid="code-editor-cm" data-ready={ready ? "1" : "0"}>
          <div ref={host} />
          {!ready && (
            <pre
              className="m-0 min-h-80 overflow-auto bg-[var(--code-bg)] p-3 font-mono text-[13px] leading-5 text-[var(--code-text)]"
              aria-hidden
            >
              {value}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
