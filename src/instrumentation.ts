import type { Instrumentation } from "next";
import { AlertLimiter, alertText, formatServerError, isControlFlow } from "@/lib/observability";
import { buildInfo } from "@/lib/version";

const limiter = new AlertLimiter();

/**
 * Every server error (render, route handler, Server Action, proxy) becomes one structured JSON log
 * line. If ERROR_WEBHOOK_URL is set (app.env), the first error in each 5-minute window is also POSTed
 * there (Slack/Discord/ntfy-compatible body) so the owner gets a phone notification.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (isControlFlow(err)) return;
  const record = formatServerError(err, request, context, buildInfo().sha);
  console.error(JSON.stringify(record));

  const { env } = await import("@/lib/env");
  let url: string | undefined;
  try {
    url = env().ERROR_WEBHOOK_URL;
  } catch {
    return; // invalid environment: the line above is all we can do
  }
  if (!url || !limiter.allow()) return;
  const text = alertText(record);
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, content: text, error: record }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    console.error(JSON.stringify({ level: "warn", msg: "error webhook failed", detail: e instanceof Error ? e.message : String(e) }));
  }
};
