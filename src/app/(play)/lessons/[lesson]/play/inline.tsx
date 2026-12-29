/** `code` and **key terms** (green) inside a sentence, for places where a Markdown block can't go (buttons, captions). */
export function Inline({ children }: { children: string }) {
  return children.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => {
    if (part.startsWith("`"))
      return (
        <code key={i} className="rounded-md border border-border bg-surface-2 px-1 py-0.5 font-mono text-[0.88em]">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith("**")) return <strong key={i} className="text-accent">{part.slice(2, -2)}</strong>;
    return part;
  });
}
