"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** For what appears after a tap: when it appears behind the footer, the page scrolls just far enough to show it. */
export function IntoView({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
  }, []);
  return (
    <div ref={box} className="scroll-mt-16 scroll-mb-28">
      {children}
    </div>
  );
}
