import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AiStatusBanner } from "@/components/ai-status";
import { PageHeader } from "@/components/ui";
import { aiMode } from "@/lib/env";
import { getThread } from "@/lib/db/queries/chat";
import { getLesson } from "@/lib/db/queries/curriculum";
import { ChatBox } from "../chat-box";
import { DeleteThreadButton } from "./delete-thread";
import { LicenceNote } from "@/components/licence-note";
import { SourceExcerpt } from "@/components/source-excerpt";
import { GitHubError, repoLicense } from "@/lib/github/client";
import { loadThreadExcerpt } from "@/lib/github/excerpt";
import { githubBlobUrl, ThreadSource } from "@/lib/github/source";

export const metadata: Metadata = { title: "Tutor" };

const GENERAL_SUGGESTIONS = [
  "Explain the difference between volatile and atomic on Cortex-M",
  "How do I debug a HardFault?",
  "When should I use DMA instead of interrupts for UART?",
];

function sourceLabel(s: ThreadSource) {
  return `${s.owner}/${s.repo} ${s.path} L${s.startLine}–${s.endLine}`;
}

/** The pinned excerpt (PW-18) shown above the chat, with attribution; null when it cannot be loaded. */
async function SourcePanel({ source }: { source: ThreadSource }) {
  let excerpt: Awaited<ReturnType<typeof loadThreadExcerpt>> = null;
  let error: string | null = null;
  try {
    excerpt = await loadThreadExcerpt(source);
    if (!excerpt) error = "Those lines are not in the file at this commit.";
  } catch (e) {
    if (!(e instanceof GitHubError)) throw e;
    error = e.message;
  }
  const licence = await repoLicense(source.owner, source.repo, source.sha);
  return (
    <section className="card mb-4 flex flex-col gap-2" data-testid="tutor-source">
      <p className="text-sm">
        Grounded in{" "}
        <a
          className="underline"
          href={githubBlobUrl(source.owner, source.repo, source.sha, source.path, source.startLine, source.endLine)}
          target="_blank"
          rel="noreferrer"
        >
          {sourceLabel(source)}
        </a>
        . The tutor sees only these lines; line citations outside them are marked unverified.
      </p>
      {excerpt ? (
        <SourceExcerpt lines={excerpt.lines} start={source.startLine} testId="tutor-excerpt" />
      ) : (
        <p className="text-sm text-danger" data-testid="tutor-source-error">
          {error}
        </p>
      )}
      <LicenceNote owner={source.owner} repo={source.repo} sha={source.sha} licence={licence} />
    </section>
  );
}

export default async function ThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ thread: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { thread: threadParam } = await params;

  if (threadParam === "new") {
    const sp = await searchParams;
    const lessonSlug = sp.lesson;
    const lesson = typeof lessonSlug === "string" ? await getLesson(lessonSlug) : null;
    const parsed =
      typeof sp.owner === "string"
        ? ThreadSource.safeParse({
            owner: sp.owner,
            repo: sp.repo,
            sha: sp.sha,
            path: sp.path,
            startLine: Number(sp.start),
            endLine: Number(sp.end),
          })
        : null;
    const source = parsed?.success ? parsed.data : undefined;
    const suggestions = source
      ? [
          "Explain what these lines do, step by step",
          "What could go wrong here (races, overflow, error paths)?",
          "How would I test this code?",
        ]
      : lesson
        ? [
            `Summarize "${lesson.title}" in 5 bullet points`,
            `Give me a practice exercise for "${lesson.title}"`,
            `What are common bugs related to ${lesson.title.toLowerCase()}?`,
          ]
        : GENERAL_SUGGESTIONS;
    return (
      <>
        <PageHeader
          title="New chat"
          subtitle={source ? `About: ${sourceLabel(source)}` : lesson ? `About: ${lesson.title}` : "General question"}
          back={lesson ? { href: `/lessons/${lesson.slug}`, label: "Back to lesson" } : { href: "/tutor", label: "All chats" }}
        />
        <AiStatusBanner mode={aiMode()} context="tutor" />
        {parsed && !parsed.success && (
          <p className="card mb-4 text-sm text-danger" data-testid="tutor-source-invalid">
            That code selection is not valid (at most the excerpt limit, inside one file). Asking a general question instead.
          </p>
        )}
        {source && <SourcePanel source={source} />}
        <ChatBox lessonSlug={lesson?.slug} source={source} initialMessages={[]} suggestions={suggestions} />
      </>
    );
  }

  const id = Number(threadParam);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const thread = await getThread(id);
  if (!thread) notFound();
  const pinned = thread.source ? ThreadSource.safeParse(thread.source) : null;
  const source = pinned?.success ? pinned.data : undefined;

  return (
    <>
      <PageHeader
        title={thread.title}
        subtitle={source ? `About: ${sourceLabel(source)}` : thread.lesson ? `About: ${thread.lesson.title}` : undefined}
        back={{ href: "/tutor", label: "All chats" }}
        action={<DeleteThreadButton id={thread.id} />}
      />
      <AiStatusBanner mode={aiMode()} context="tutor" />
      {source && <SourcePanel source={source} />}
      <ChatBox
        key={thread.id}
        threadId={thread.id}
        source={source}
        initialMessages={thread.messages.map((m) => ({ id: String(m.id), role: m.role, content: m.content }))}
      />
    </>
  );
}
