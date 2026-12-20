import type { AiMode } from "@/lib/env";

/** Explains the current AI mode. Renders nothing when AI is live. */
export function AiStatusBanner({ mode, context = "general" }: { mode: AiMode; context?: "general" | "tutor" | "lesson" }) {
  if (mode === "live") return null;
  const text =
    mode === "mock"
      ? "Mock mode — AI responses are deterministic placeholders for development and tests. No API calls are made."
      : context === "tutor"
        ? "The AI tutor is offline (no API key configured). You can still ask: answers are links and excerpts from your own lessons."
        : context === "lesson"
          ? "AI generation is unavailable (no API key configured). Hand-written lessons, lesson checks, exercises and the Design Studio work fully."
          : "AI features are unavailable: no Anthropic API key is configured. Everything hand-written keeps working.";
  return (
    <p className="mb-3 rounded-xl bg-surface-2 p-3 text-sm text-muted" data-testid={mode === "mock" ? "mock-banner" : "ai-off-banner"}>
      {text}
    </p>
  );
}
