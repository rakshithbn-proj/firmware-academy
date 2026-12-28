"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

type Item = { href: string; label: string; icon: string; match: (p: string) => boolean };

/** Bottom tabs on phones (5 max); the desktop sidebar shows every destination. */
const PRIMARY: Item[] = [
  { href: "/", label: "Home", icon: "home", match: (p) => p === "/" },
  {
    href: "/tracks",
    label: "Learn",
    icon: "book",
    match: (p) => p.startsWith("/tracks") || p.startsWith("/lessons") || p.startsWith("/coverage") || p.startsWith("/search"),
  },
  {
    href: "/practice",
    label: "Practice",
    icon: "target",
    match: (p) => ["/practice", "/review", "/exercises", "/studio", "/plan", "/interview"].some((x) => p.startsWith(x)),
  },
  { href: "/tutor", label: "Tutor", icon: "chat", match: (p) => p.startsWith("/tutor") },
  {
    href: "/more",
    label: "More",
    icon: "layers",
    match: (p) => ["/more", "/library", "/explore", "/settings", "/downloads", "/debug"].some((x) => p.startsWith(x)),
  },
];

const DESKTOP: Item[] = [
  PRIMARY[0],
  PRIMARY[1],
  { href: "/search", label: "Search", icon: "search", match: (p) => p.startsWith("/search") },
  { href: "/practice", label: "Practice", icon: "target", match: (p) => p === "/practice" },
  { href: "/plan", label: "90-day plan", icon: "flame", match: (p) => p.startsWith("/plan") },
  { href: "/interview", label: "Interview readiness", icon: "briefcase", match: (p) => p.startsWith("/interview") },
  { href: "/review", label: "Review cards", icon: "cards", match: (p) => p.startsWith("/review") },
  { href: "/exercises", label: "Coding exercises", icon: "code", match: (p) => p.startsWith("/exercises") },
  { href: "/studio", label: "Design Studio", icon: "clock", match: (p) => p.startsWith("/studio") },
  PRIMARY[3],
  { href: "/debug", label: "Debugging assistant", icon: "bug", match: (p) => p.startsWith("/debug") },
  { href: "/library", label: "Notes & history", icon: "note", match: (p) => p.startsWith("/library") },
  { href: "/explore", label: "Source explorer", icon: "github", match: (p) => p.startsWith("/explore") },
  { href: "/downloads", label: "Offline", icon: "download", match: (p) => p.startsWith("/downloads") },
  { href: "/coverage", label: "Coverage", icon: "check", match: (p) => p.startsWith("/coverage") },
  { href: "/settings", label: "Settings", icon: "settings", match: (p) => p.startsWith("/settings") },
];

function Badge({ n }: { n: number }) {
  return (
    <span className="min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-bold text-white dark:text-bg">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function BottomNav({ dueCount = 0 }: { dueCount?: number }) {
  const pathname = usePathname();
  return (
    <>
      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80 lg:hidden"
      >
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {PRIMARY.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                    active ? "text-accent" : "text-muted"
                  }`}
                >
                  <Icon name={item.icon} className="size-6" />
                  {item.label}
                  {item.href === "/practice" && dueCount > 0 && (
                    <span className="absolute top-1.5 left-1/2 ml-2">
                      <Badge n={dueCount} />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav
        aria-label="Sidebar"
        className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto border-r border-border bg-surface px-3 py-5 lg:flex"
      >
        <p className="mb-4 px-3 text-sm font-bold">Firmware Academy</p>
        <ul className="flex flex-col gap-0.5">
          {DESKTOP.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm ${
                    active ? "bg-accent-soft font-semibold text-accent" : "text-muted hover:bg-surface-2 hover:text-text"
                  }`}
                >
                  <Icon name={item.icon} className="size-5" />
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/review" && dueCount > 0 && <Badge n={dueCount} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
