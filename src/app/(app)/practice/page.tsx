import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { RevisionCard, WeakTopicsCard } from "@/components/recommendations";
import { PageHeader } from "@/components/ui";
import { dueCount } from "@/lib/db/queries/flashcards";
import { lessonStats } from "@/lib/db/queries/library";
import { exerciseSummary } from "@/lib/db/queries/exercises";
import { drills } from "@/lib/learning/drill-bank";
import { revisionQueue, weakTopics } from "@/lib/learning/recommend";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage() {
  const [due, stats, ex] = await Promise.all([dueCount(), lessonStats(), exerciseSummary()]);
  const links = [
    { href: "/exercises", icon: "code", title: "Coding exercises", body: `${ex.solved}/${ex.total} solved`, testId: "practice-exercises" },
    { href: "/studio", icon: "clock", title: "Design Studio", body: "5 · 15 · 45 · 60 min sessions", testId: "practice-studio" },
    { href: "/plan", icon: "flame", title: "90-day plan", body: "Your week's lessons, drills and loops", testId: "practice-plan" },
    { href: "/interview", icon: "target", title: "Interview readiness", body: `${drills.length} timed drills · mock loops`, testId: "practice-interview" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Practice" />
      <Link href="/review" className="card flex items-center justify-between gap-3" data-testid="practice-review">
        <span>
          <span className="block text-lg font-semibold">{due ? `${due} card${due === 1 ? "" : "s"} due` : "No cards due"}</span>
          <span className="block text-sm text-muted">Review cards</span>
        </span>
        <span className={due ? "btn-primary" : "btn-secondary"}>{due ? "Start review" : "Open"}</span>
      </Link>
      <ul className="card divide-y divide-border p-0">
        {links.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="flex items-center gap-3 px-4 py-3" data-testid={t.testId}>
              <Icon name={t.icon} className="size-5 shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t.title}</span>
                <span className="block text-sm text-muted">{t.body}</span>
              </span>
              <Icon name="arrowRight" className="size-4 shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <WeakTopicsCard items={weakTopics(stats)} />
        <RevisionCard items={revisionQueue(stats)} />
      </div>
    </div>
  );
}
