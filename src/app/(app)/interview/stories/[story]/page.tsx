import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { getStory } from "@/lib/db/queries/stories";
import { StoryEditor } from "./editor";

export const metadata: Metadata = { title: "Story" };

export default async function StoryPage({ params }: { params: Promise<{ story: string }> }) {
  const id = Number((await params).story);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const s = await getStory(id);
  if (!s) notFound();
  return (
    <>
      <PageHeader title="Your story" subtitle="Situation, task, action, result, learning" back={{ href: "/interview/stories", label: "Story bank" }} />
      <StoryEditor
        id={s.id}
        initial={{
          title: s.title,
          scope: s.scope,
          competencies: s.competencies,
          situation: s.situation,
          task: s.task,
          action: s.action,
          result: s.result,
          learning: s.learning,
        }}
      />
    </>
  );
}
