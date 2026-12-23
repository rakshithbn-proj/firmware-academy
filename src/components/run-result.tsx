export const RUN_STATUS_LABEL: Record<string, string> = {
  passed: "All tests passed",
  failed: "Some tests failed",
  compile_error: "Compile error",
  runtime_error: "Crashed",
  timeout: "Timed out",
};

/** What the code runner reported: status, checks passed and the output, with PASS and FAIL lines coloured. */
export function RunResult({
  result,
  note,
}: {
  result: { status: string; passed: number; total: number; output: string };
  note?: string;
}) {
  return (
    <div className={`card text-sm ${result.status === "passed" ? "border-accent" : "border-danger"}`} role="status" data-testid="run-result">
      <p className="mb-2 font-semibold">
        {RUN_STATUS_LABEL[result.status] ?? result.status}
        {result.total > 0 && ` — ${result.passed}/${result.total} checks`}
        {note}
      </p>
      <pre className="max-h-72 overflow-auto rounded-lg bg-surface-2 p-2 text-xs whitespace-pre-wrap" tabIndex={0}>
        {result.output.split("\n").map((line, i) => (
          <span key={i} className={line.startsWith("PASS") ? "text-accent" : line.startsWith("FAIL") ? "text-danger" : ""}>
            {line}
            {"\n"}
          </span>
        ))}
      </pre>
    </div>
  );
}
