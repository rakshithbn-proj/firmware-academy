/** Verbatim lines of a pinned file with their real line numbers. */
export function SourceExcerpt({ lines, start, testId }: { lines: string[]; start: number; testId?: string }) {
  const width = String(start + lines.length - 1).length;
  return (
    <pre className="-mx-4 overflow-x-auto bg-surface-2 py-2 font-mono text-[12.5px] leading-5 lg:mx-0 lg:rounded-xl" data-testid={testId}>
      {lines.map((l, i) => (
        <div key={i} className="flex">
          <span className="shrink-0 px-2 text-right text-muted select-none" style={{ minWidth: `${width + 2}ch` }}>
            {start + i}
          </span>
          <span className="pr-4 whitespace-pre">{l || " "}</span>
        </div>
      ))}
    </pre>
  );
}
