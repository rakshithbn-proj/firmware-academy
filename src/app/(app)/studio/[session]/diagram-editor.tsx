"use client";

import { DiagramView } from "@/components/diagram";
import { MAX_DIAGRAM_CHARS, parseDiagram } from "@/lib/learning/diagram";

const EXAMPLE = "Sensor -> MCU: SPI, 1 kHz\nMCU <-> Radio: UART\ngroup Always on: MCU";

/** The diagram's text, with the drawing below it updating while typing. */
export function DiagramEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { errors } = parseDiagram(value);
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <label htmlFor="diagram" className="text-sm font-semibold">
        Diagram (optional)
      </label>
      <p className="text-xs text-muted">
        One link per line: <code>A -&gt; B: label</code>. Use <code>&lt;-&gt;</code> for both ways and{" "}
        <code>group Name: A, B</code> to mark a partition.
      </p>
      <textarea
        id="diagram"
        className="input min-h-28 font-mono text-sm leading-relaxed"
        value={value}
        maxLength={MAX_DIAGRAM_CHARS}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={EXAMPLE}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={errors.length ? "diagram-errors" : undefined}
        data-testid="diagram-text"
      />
      {errors.length > 0 && (
        <ul id="diagram-errors" className="text-xs text-danger" data-testid="diagram-errors">
          {errors.slice(0, 3).map((e) => (
            <li key={`${e.line}-${e.message}`}>
              Line {e.line}: {e.message}
            </li>
          ))}
        </ul>
      )}
      <DiagramView text={value} />
    </div>
  );
}
