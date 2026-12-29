import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLesson } from "@/lib/db/queries/curriculum";
import { markLessonViewed } from "@/lib/db/queries/progress";
import { getPlayLesson } from "@/lib/play";
import { Player } from "./player";

type Props = { params: Promise<{ lesson: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getPlayLesson((await params).lesson)?.title ?? "Lesson" };
}

export default async function PlayPage({ params }: Props) {
  const slug = (await params).lesson;
  const script = getPlayLesson(slug);
  const lesson = script && (await getLesson(slug));
  if (!lesson) notFound();
  await markLessonViewed(lesson.id);
  return <Player lesson={script} topic={lesson.title} />;
}
