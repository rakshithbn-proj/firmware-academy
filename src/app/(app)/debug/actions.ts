"use server";

import { z } from "zod";
import { aiErrorMessage } from "@/lib/ai/errors";
import { analyzeDump } from "@/lib/ai/features";
import type { DebugAnalysisOutput } from "@/lib/ai/schemas";
import { requireSession } from "@/lib/auth/session";
import { lessonTitles } from "@/lib/db/queries/curriculum";
import { aiMode } from "@/lib/env";
import { DEBUG_ALLOWED_SLUGS, decodeDump, KIND_LABEL, MAX_DUMP_CHARS, type Decoded } from "@/lib/learning/crash-decode";

export type DebugState = {
  dump?: string;
  decoded?: Decoded;
  ai?: DebugAnalysisOutput | null;
  aiError?: string;
  titles?: Record<string, string>;
  error?: string;
};

const Dump = z
  .string()
  .trim()
  .min(20, "Paste a dump or log: at least a line or two.")
  .max(MAX_DUMP_CHARS, `Paste at most ${MAX_DUMP_CHARS.toLocaleString("en")} characters: the part around the failure.`);

/**
 * Decode a pasted dump (always, no AI) and optionally ask the AI to analyse it. Nothing is stored:
 * dumps can contain proprietary code paths, so they live only in this request (ADR-039).
 */
export async function analyzeDumpAction(_prev: DebugState, formData: FormData): Promise<DebugState> {
  await requireSession();
  const parsed = Dump.safeParse(formData.get("dump") ?? "");
  if (!parsed.success) return { dump: String(formData.get("dump") ?? "").slice(0, MAX_DUMP_CHARS), error: parsed.error.issues[0].message };
  const dump = parsed.data;
  const decoded = decodeDump(dump);
  const titles = await lessonTitles([...new Set([...decoded.lessons.map((l) => l.slug), ...DEBUG_ALLOWED_SLUGS])]);

  let ai: DebugAnalysisOutput | null = null;
  let aiError: string | undefined;
  if (formData.get("mode") === "ai") {
    if (aiMode() === "off") aiError = "AI is off on this server; the decode above needs no AI.";
    else {
      try {
        ai = await analyzeDump({
          kind: KIND_LABEL[decoded.kind],
          facts: decoded.facts,
          findings: decoded.findings.map((f) => `${f.title}: ${f.detail}`),
          trace: decoded.trace,
          dump,
          lessons: [...titles].map(([slug, title]) => ({ slug, title })),
        });
      } catch (err) {
        aiError = aiErrorMessage(err);
      }
    }
  }
  return { dump, decoded, ai, aiError, titles: Object.fromEntries(titles) };
}
