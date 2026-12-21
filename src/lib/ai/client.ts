import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BetaMessage, BetaMessageParam, BetaTextBlockParam } from "@anthropic-ai/sdk/resources/beta/messages/messages";
import type { z } from "zod";
import { aiMode, aiMockEnabled, env } from "@/lib/env";
import { assertWithinBudget, recordUsage } from "./budget";
import { chunk } from "./mock";

export type Feature =
  | "tutor"
  | "lesson"
  | "quiz"
  | "flashcards"
  | "design_review"
  | "source_lesson"
  | "debug_analysis"
  | "drill_feedback"
  | "code_review";
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

/** Server-side refusal fallbacks (re-run on a fallback model if the primary declines). */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export class AiRefusalError extends Error {
  constructor(message = "The AI declined to answer this request.") {
    super(message);
    this.name = "AiRefusalError";
  }
}

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export const AI_OFF_MESSAGE = "AI features are unavailable: no Anthropic API key is configured on the server.";

/** AI is switched off (no key): fail fast, before budget checks or network calls. */
export class AiOffError extends AiUnavailableError {
  constructor() {
    super(AI_OFF_MESSAGE);
    this.name = "AiOffError";
  }
}

function assertAiAvailable() {
  if (aiMode() === "off") throw new AiOffError();
}

let sdk: Anthropic | undefined;
function anthropic(): Anthropic {
  if (!sdk) {
    // 2 automatic retries with backoff (SDK default); generous timeout for long generations.
    sdk = new Anthropic({ apiKey: env().ANTHROPIC_API_KEY, maxRetries: 2, timeout: 5 * 60 * 1000 });
  }
  return sdk;
}

function cachedSystem(blocks: string[]): BetaTextBlockParam[] {
  // The first block is the stable, shared system prompt → cache breakpoint after it.
  return blocks.map((text, i) => (i === 0 ? { type: "text", text, cache_control: { type: "ephemeral" } } : { type: "text", text }));
}

async function record(feature: Feature, message: Pick<BetaMessage, "model" | "usage" | "stop_reason">) {
  await recordUsage({
    feature,
    model: message.model,
    mocked: false,
    stopReason: message.stop_reason,
    usage: {
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
    },
  });
}

async function recordMock(feature: Feature) {
  await recordUsage({ feature, model: "mock", mocked: true, usage: { inputTokens: 0, outputTokens: 0 } });
}

/**
 * A stream that fails or is aborted part-way still consumed tokens (PW-17): the input was processed
 * and some output produced. Record what the last stream snapshot reports so the monthly budget does
 * not under-count. Never masks the original error.
 */
async function recordPartial(feature: Feature, snapshot: BetaMessage | undefined, aborted: boolean) {
  if (!snapshot) return; // failed before message_start: nothing was reported, nothing to record
  try {
    await record(feature, { ...snapshot, stop_reason: (aborted ? "aborted" : "error") as BetaMessage["stop_reason"] });
  } catch (e) {
    console.error("[ai] failed to record partial usage:", e instanceof Error ? e.message : e);
  }
}

function mapError(err: unknown): never {
  if (err instanceof Anthropic.AuthenticationError) throw new AiUnavailableError("The Anthropic API key was rejected.");
  if (err instanceof Anthropic.RateLimitError) throw new AiUnavailableError("Rate limited by the Anthropic API. Try again shortly.");
  if (err instanceof Anthropic.APIConnectionError) throw new AiUnavailableError("Could not reach the Anthropic API.");
  if (err instanceof Anthropic.APIError) throw new AiUnavailableError(`Anthropic API error (${err.status ?? "?"}).`);
  throw err;
}

/**
 * One-shot structured generation, validated against a zod schema.
 * `mock` supplies the deterministic result used in mock mode.
 */
export async function generateStructured<S extends z.ZodType>(opts: {
  feature: Feature;
  system: string[];
  prompt: string;
  schema: S;
  effort: Effort;
  maxTokens?: number;
  mock: () => z.infer<S>;
}): Promise<z.infer<S>> {
  assertAiAvailable();
  await assertWithinBudget();
  if (aiMockEnabled()) {
    await recordMock(opts.feature);
    return opts.schema.parse(opts.mock());
  }

  let message;
  let snapshot: BetaMessage | undefined;
  try {
    // Streaming keeps long generations clear of HTTP timeouts; finalMessage() assembles the result.
    const stream = anthropic().beta.messages.stream({
      model: env().ANTHROPIC_MODEL,
      max_tokens: opts.maxTokens ?? 16000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      system: cachedSystem(opts.system),
      messages: [{ role: "user", content: opts.prompt }],
      output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.schema) },
    });
    stream.on("streamEvent", (_event, snap) => {
      snapshot = snap;
    });
    message = await stream.finalMessage();
  } catch (err) {
    await recordPartial(opts.feature, snapshot, false);
    mapError(err);
  }

  await record(opts.feature, message);
  if (message.stop_reason === "refusal") throw new AiRefusalError();
  if (message.stop_reason === "max_tokens") throw new AiUnavailableError("The AI response was cut off. Try again.");
  if (message.parsed_output == null) throw new AiUnavailableError("The AI returned an invalid response. Try again.");
  return opts.schema.parse(message.parsed_output);
}

export type StreamResult = { text: string; refused: boolean };

/**
 * Streamed free-text reply (tutor). Calls `onText` for each delta and resolves with the full
 * text once done. Usage is recorded when the stream finishes, and also when it fails or is aborted
 * part-way (from the last snapshot), so cancelled replies still count against the budget.
 */
export async function streamText(opts: {
  feature: Feature;
  system: string[];
  messages: BetaMessageParam[];
  effort: Effort;
  maxTokens?: number;
  onText: (delta: string) => void;
  signal?: AbortSignal;
  mock: () => string;
}): Promise<StreamResult> {
  assertAiAvailable();
  await assertWithinBudget();
  if (aiMockEnabled()) {
    const text = opts.mock();
    for (const piece of chunk(text)) {
      if (opts.signal?.aborted) break;
      opts.onText(piece);
      await new Promise((r) => setTimeout(r, 5));
    }
    await recordMock(opts.feature);
    return { text, refused: false };
  }

  let text = "";
  let message: BetaMessage;
  let snapshot: BetaMessage | undefined;
  try {
    const stream = anthropic().beta.messages.stream(
      {
        model: env().ANTHROPIC_MODEL,
        max_tokens: opts.maxTokens ?? 8000,
        betas: [FALLBACK_BETA],
        fallbacks: "default",
        system: cachedSystem(opts.system),
        messages: opts.messages,
        // Cache the growing conversation prefix across turns.
        cache_control: { type: "ephemeral" },
        output_config: { effort: opts.effort },
      },
      { signal: opts.signal },
    );
    stream.on("streamEvent", (_event, snap) => {
      snapshot = snap;
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        text += event.delta.text;
        opts.onText(event.delta.text);
      }
    }
    message = await stream.finalMessage();
  } catch (err) {
    await recordPartial(opts.feature, snapshot, opts.signal?.aborted ?? false);
    mapError(err);
  }

  await record(opts.feature, message);
  if (message.stop_reason === "refusal") {
    const note = "\n\n_The AI declined to continue this answer._";
    opts.onText(note);
    return { text: text + note, refused: true };
  }
  return { text, refused: false };
}
