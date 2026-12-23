import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { listStories } from "@/lib/db/queries/stories";
import { competencyTitle, getQuestion, isTellable } from "@/lib/learning/stories";
import { Rehearsal } from "./rehearsal";

export const metadata: Metadata = { title: "Practise a story" };

export default async function PractisePage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams;
  const question = typeof q === "string" ? getQuestion(q) : undefined;
  if (!question) redirect("/interview/stories");
  const matches = (s: { competencies: string[] }) => s.competencies.includes(question.competency);
  const stories = (await listStories()).filter(isTellable).sort((a, b) => Number(matches(b)) - Number(matches(a)));
  return (
    <>
      <PageHeader title="Practise a story" subtitle="Answer out loud, then rate what you said" back={{ href: "/interview/stories", label: "Story bank" }} />
      <Rehearsal
        key={question.id}
        question={{ id: question.id, text: question.text, competency: competencyTitle(question.competency) }}
        stories={stories.map((s) => ({
          id: s.id,
          title: s.title.trim() || "Untitled story",
          matches: matches(s),
          parts: { situation: s.situation, task: s.task, action: s.action, result: s.result, learning: s.learning },
        }))}
      />
    </>
  );
}
