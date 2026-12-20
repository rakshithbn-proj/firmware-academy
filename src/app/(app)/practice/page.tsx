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
  const tiles = [
    { href: "/review", icon: "cards", title: "Review cards", body: due ? `${due} due now` : "Nothing due", testId: "practice-review" },
    { href: "/exercises", icon: "code", title: "Coding exercises", body: `${ex.solved}/${ex.total} solved`, testId: "practice-exercises" },
    { href: "/studio", icon: "clock", title: "Design Studio", body: "5 · 15 · 45 · 60 min sessions", testId: "practice-studio" },
    { href: "/plan", icon: "flame", title: "90-day plan", body: "Your week's lessons, drills and loops", testId: "practice-plan" },
    { href: "/interview", icon: "target", title: "Interview readiness", body: `${drills.length} timed drills · mock loops`, testId: "practice-interview" },
  ];
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Practice" subtitle="Recall, code and design — the work that makes it stick." />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="card flex h-full items-center gap-3 sm:flex-col sm:items-start" data-testid={t.testId}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name={t.icon} className="size-5" />
              </span>
              <span>
                <span className="block font-semibold">{t.title}</span>
                <span className="block text-sm text-muted">{t.body}</span>
              </span>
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
