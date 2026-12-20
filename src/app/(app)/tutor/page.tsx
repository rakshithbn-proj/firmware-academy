import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { AiStatusBanner } from "@/components/ai-status";
import { listThreads } from "@/lib/db/queries/chat";
import { aiMode } from "@/lib/env";

export const metadata: Metadata = { title: "Tutor" };

export default async function TutorIndexPage() {
  const threads = await listThreads();
  return (
    <>
      <PageHeader
        title="Tutor"
        subtitle="Ask anything about firmware and embedded systems."
        action={
          <Link href="/tutor/new" className="btn-primary px-3" data-testid="new-chat">
            <Icon name="plus" className="size-4" /> New
          </Link>
        }
      />
      <AiStatusBanner mode={aiMode()} context="tutor" />
      {threads.length === 0 ? (
        <EmptyState icon="chat" title="No conversations yet">
          Start a new chat, or open a lesson and tap &ldquo;Ask the tutor&rdquo;.
        </EmptyState>
      ) : (
        <ul className="card divide-y divide-border p-0">
          {threads.map((t) => (
            <li key={t.id}>
              <Link href={`/tutor/${t.id}`} className="flex min-h-16 flex-col justify-center px-4 py-3">
                <span className="line-clamp-1 font-medium">{t.title}</span>
                <span className="mt-0.5 text-xs text-muted">
                  {t.lessonTitle ? `${t.lessonTitle} · ` : ""}
                  {t.updatedAt.toLocaleDateString("en", { month: "short", day: "numeric" })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
