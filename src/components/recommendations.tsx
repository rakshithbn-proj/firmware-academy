import Link from "next/link";
import type { RevisionItem, WeakTopic } from "@/lib/learning/recommend";
import { Icon } from "./icons";

export function WeakTopicsCard({ items }: { items: WeakTopic[] }) {
  return (
    <section className="card" aria-labelledby="weak-heading" data-testid="weak-topics">
      <h2 id="weak-heading" className="mb-1 flex items-center gap-2 font-semibold">
        <Icon name="target" className="size-5 text-accent" /> Weak topics
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Nothing flagged. Weak topics come from quiz misses, forgotten cards and unsolved exercises.</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {items.map((w) => (
            <li key={w.slug}>
              <Link href={`/lessons/${w.slug}`} className="flex min-h-12 flex-col justify-center py-1.5">
                <span className="font-medium">{w.title}</span>
                <span className="text-xs text-muted">{w.reasons.join(" · ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RevisionCard({ items }: { items: RevisionItem[] }) {
  return (
    <section className="card" aria-labelledby="revision-heading" data-testid="revision">
      <h2 id="revision-heading" className="mb-1 flex items-center gap-2 font-semibold">
        <Icon name="clock" className="size-5 text-accent" /> Due for revision
      </h2>
      {items.length === 0 ? (
        <p className="text-sm text-muted">Nothing due. Completed lessons come back after 3, 10, 30 and 90 days.</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {items.map((r) => (
            <li key={r.slug}>
              <Link href={`/lessons/${r.slug}`} className="flex min-h-12 flex-col justify-center py-1.5">
                <span className="font-medium">{r.title}</span>
                <span className="text-xs text-muted">{r.reason}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
