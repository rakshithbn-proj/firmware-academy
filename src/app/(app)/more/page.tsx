import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "More" };

const LINKS = [
  { href: "/search", icon: "search", title: "Search lessons", body: "Find any section in any lesson. Local search, no AI." },
  { href: "/plan", icon: "target", title: "90-day interview plan", body: "Diagnostic, weekly focus, daily routine and progress." },
  {
    href: "/debug",
    icon: "bug",
    title: "Debugging assistant",
    body: "Decode a HardFault dump, kernel oops or log, with links to the lessons.",
  },
  { href: "/library", icon: "note", title: "Notes, bookmarks & history", body: "Everything you've written, saved and read." },
  {
    href: "/explore",
    icon: "github",
    title: "Source explorer",
    body: "Read real firmware and kernel code from GitHub, pinned to a commit.",
  },
  { href: "/downloads", icon: "download", title: "Offline lessons", body: "Download tracks to read without a connection." },
  { href: "/coverage", icon: "check", title: "Curriculum coverage", body: "Which lessons are complete, partial or planned." },
  { href: "/settings", icon: "settings", title: "Settings", body: "AI status, budget, install and sign out." },
];

export default function MorePage() {
  return (
    <>
      <PageHeader title="More" />
      <ul className="flex flex-col gap-3">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="card flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon name={l.icon} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{l.title}</span>
                <span className="block text-sm text-muted">{l.body}</span>
              </span>
              <Icon name="arrowRight" className="size-4 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
