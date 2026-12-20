import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AiStatusBanner } from "@/components/ai-status";
import { PageHeader } from "@/components/ui";
import { aiMode } from "@/lib/env";
import { getThread } from "@/lib/db/queries/chat";
import { getLesson } from "@/lib/db/queries/curriculum";
import { ChatBox } from "../chat-box";
import { DeleteThreadButton } from "./delete-thread";

export const metadata: Metadata = { title: "Tutor" };

const GENERAL_SUGGESTIONS = [
  "Explain the difference between volatile and atomic on Cortex-M",
  "How do I debug a HardFault?",
  "When should I use DMA instead of interrupts for UART?",
];

export default async function ThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ thread: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { thread: threadParam } = await params;

  if (threadParam === "new") {
    const { lesson: lessonSlug } = await searchParams;
    const lesson = typeof lessonSlug === "string" ? await getLesson(lessonSlug) : null;
    const suggestions = lesson
      ? [`Summarize "${lesson.title}" in 5 bullet points`, `Give me a practice exercise for "${lesson.title}"`, `What are common bugs related to ${lesson.title.toLowerCase()}?`]
      : GENERAL_SUGGESTIONS;
    return (
      <>
        <PageHeader
          title="New chat"
          subtitle={lesson ? `About: ${lesson.title}` : "General question"}
          back={lesson ? { href: `/lessons/${lesson.slug}`, label: "Back to lesson" } : { href: "/tutor", label: "All chats" }}
        />
        <AiStatusBanner mode={aiMode()} context="tutor" />
        <ChatBox lessonSlug={lesson?.slug} initialMessages={[]} suggestions={suggestions} />
      </>
    );
  }

  const id = Number(threadParam);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const thread = await getThread(id);
  if (!thread) notFound();

  return (
    <>
      <PageHeader
        title={thread.title}
        subtitle={thread.lesson ? `About: ${thread.lesson.title}` : undefined}
        back={{ href: "/tutor", label: "All chats" }}
        action={<DeleteThreadButton id={thread.id} />}
      />
      <AiStatusBanner mode={aiMode()} context="tutor" />
      <ChatBox
        key={thread.id}
        threadId={thread.id}
        initialMessages={thread.messages.map((m) => ({ id: String(m.id), role: m.role, content: m.content }))}
      />
    </>
  );
}
