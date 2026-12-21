// Structured server error reporting (PW-04). Pure formatting + an optional, rate-limited webhook.
// One JSON line per error goes to stdout/stderr, where `docker compose logs app` shows it.
// Never logs headers, cookies, query strings or request bodies.

export type RequestInfo = { path: string; method: string };
export type ErrorContext = { routerKind?: string; routePath?: string; routeType?: string };

export type ServerErrorRecord = {
  level: "error";
  ts: string;
  msg: string;
  name: string;
  digest?: string;
  method: string;
  path: string;
  routePath?: string;
  routeType?: string;
  sha: string;
  stack?: string[];
};

const MAX_MSG = 500;
const MAX_STACK_LINES = 12;

export function formatServerError(
  err: unknown,
  request: RequestInfo,
  context: ErrorContext,
  sha: string,
  now = new Date(),
): ServerErrorRecord {
  const e = err instanceof Error ? err : undefined;
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : undefined;
  return {
    level: "error",
    ts: now.toISOString(),
    msg: (e?.message ?? String(err)).slice(0, MAX_MSG),
    name: e?.name ?? typeof err,
    ...(digest ? { digest } : {}),
    method: request.method,
    path: request.path.split("?")[0], // query strings can carry user input: keep only the path
    routePath: context.routePath,
    routeType: context.routeType,
    sha,
    stack: e?.stack?.split("\n").slice(1, MAX_STACK_LINES + 1).map((l) => l.trim()),
  };
}

/** Next.js control-flow "errors" (redirect, notFound) are not failures. */
export function isControlFlow(err: unknown): boolean {
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : "";
  return digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK") || digest === "NEXT_NOT_FOUND";
}

/** At most one alert per window, so an error loop cannot flood the owner's phone. */
export class AlertLimiter {
  private last = -Infinity;
  constructor(private readonly windowMs = 5 * 60 * 1000) {}
  allow(now = Date.now()): boolean {
    if (now - this.last < this.windowMs) return false;
    this.last = now;
    return true;
  }
}

/** Short human text for chat webhooks (Slack `text`, Discord `content`, ntfy body). */
export function alertText(r: ServerErrorRecord): string {
  return `Firmware Academy server error (${r.sha.slice(0, 7)}): ${r.name}: ${r.msg} — ${r.method} ${r.path}${r.digest ? ` [digest ${r.digest}]` : ""}`;
}
