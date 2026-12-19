"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

const ITEMS = [
  { href: "/", label: "Home", icon: "home", match: (p: string) => p === "/" },
  { href: "/tracks", label: "Learn", icon: "book", match: (p: string) => p.startsWith("/tracks") || p.startsWith("/lessons") },
  { href: "/review", label: "Review", icon: "cards", match: (p: string) => p.startsWith("/review") },
  { href: "/tutor", label: "Tutor", icon: "chat", match: (p: string) => p.startsWith("/tutor") },
  { href: "/settings", label: "Settings", icon: "settings", match: (p: string) => p.startsWith("/settings") },
] as const;

export function BottomNav({ dueCount = 0 }: { dueCount?: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {ITEMS.map((item) => {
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
                {item.href === "/review" && dueCount > 0 && (
                  <span className="absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-bold text-white dark:text-bg">
                    {dueCount > 99 ? "99+" : dueCount}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
