import { z } from "zod";
import { toLessonContext } from "@/lib/ai/context";
import { BudgetExceededError } from "@/lib/ai/budget";
import { AiUnavailableError } from "@/lib/ai/client";
import { aiErrorMessage } from "@/lib/ai/errors";
import { tutorReply } from "@/lib/ai/features";
import { threadTitleFrom } from "@/lib/ai/prompts";
import { unauthorizedResponse } from "@/lib/auth/session";
import { addMessage, createThread, getThread } from "@/lib/db/queries/chat";
import { getLesson } from "@/lib/db/queries/curriculum";
import { searchCorpus } from "@/lib/db/queries/lessons";
import { aiMode } from "@/lib/env";
import { GitHubError } from "@/lib/github/client";
import { loadThreadExcerpt } from "@/lib/github/excerpt";
import { ThreadSource } from "@/lib/github/source";
import { offlineTutorReply, searchSections } from "@/lib/learning/search";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Body = z.object({
  threadId: z.number().int().positive().optional(),
  lessonSlug: z
    .string()
    .regex(/^[a-z0-9-]{1,100}$/)
    .optional(),
  message: z.string().trim().min(1).max(8000),
  /** Only on a thread's first message: a pinned excerpt to ground the thread in (PW-18). */
  source: ThreadSource.optional(),
});

/**
 * Streams a tutor reply as text/plain. Creates the thread on first message and returns its id in
 * the `X-Thread-Id` header. Both messages are persisted; the assistant message once complete.
 */
export async function POST(request: Request) {
  const denied = await unauthorizedResponse();
  if (denied) return denied;

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid request" }, { status: 400 });
  const { threadId, lessonSlug, message, source } = parsed.data;

  let thread = threadId ? await getThread(threadId) : null;
  if (threadId && !thread) return Response.json({ error: "thread not found" }, { status: 404 });

  let lessonCtx = null;
  if (thread?.lesson) {
    const full = await getLesson(thread.lesson.slug);
    lessonCtx = full ? toLessonContext(full) : null;
  }
  // The excerpt is re-read at the pinned SHA on every turn (from the Postgres file cache), never
  // taken from the client, so the tutor only ever sees the real lines.
  const pinned = thread ? thread.source : (source ?? null);
  let excerpt = null;
  if (pinned) {
    try {
      excerpt = await loadThreadExcerpt(pinned);
    } catch (err) {
      if (!(err instanceof GitHubError)) throw err;
      return Response.json({ error: err.message }, { status: 502 });
    }
    if (!excerpt) return Response.json({ error: "excerpt is outside the file" }, { status: 400 });
  }
  if (!thread) {
    const lesson = lessonSlug ? await getLesson(lessonSlug) : null;
    const created = await createThread(threadTitleFrom(message), lesson?.id ?? null, source ?? null);
    thread = { ...created, lesson: lesson ?? null, messages: [] };
    lessonCtx = lesson ? toLessonContext(lesson) : null;
  }

  const history = [...thread.messages.map((m) => ({ role: m.role, content: m.content })), { role: "user" as const, content: message }];
  await addMessage(thread.id, "user", message);
  const id = thread.id;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = "";
      const offline = async (reason: string) => {
        const hits = searchSections(await searchCorpus(), message, 3);
        const reply = offlineTutorReply(hits, reason);
        text += (text ? "\n\n" : "") + reply;
        controller.enqueue(encoder.encode(reply));
      };
      try {
        if (aiMode() === "off") {
          await offline("no Anthropic API key is configured, so answers come from your lessons only.");
          return;
        }
        const result = await tutorReply({
          history,
          lesson: lessonCtx,
          source: excerpt && pinned ? { context: excerpt.context, startLine: pinned.startLine, endLine: pinned.endLine } : null,
          signal: request.signal,
          onText: (delta) => {
            text += delta;
            controller.enqueue(encoder.encode(delta));
          },
        });
        text = result.text;
      } catch (err) {
        if (!text && (err instanceof AiUnavailableError || err instanceof BudgetExceededError)) {
          // Nothing streamed yet: fall back to grounded lesson search rather than a bare error.
          await offline(aiErrorMessage(err)).catch(() => {});
        } else {
          const note = `${text ? "\n\n" : ""}⚠️ ${aiErrorMessage(err)}`;
          text += note;
          controller.enqueue(encoder.encode(note));
        }
      } finally {
        if (text.trim()) await addMessage(id, "assistant", text).catch(() => {});
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Thread-Id": String(id),
      "X-Accel-Buffering": "no",
    },
  });
}
