import { useSyncExternalStore } from "react";

// The screen you're on, kept in this browser. settings/logout-button.tsx clears the prefix on sign-out.
const PREFIX = "fa-play-";
const listeners = new Set<() => void>();
/** Used as well as localStorage, so the player still works where storage is blocked. */
const memory = new Map<string, number>();

function read(slug: string, screens: number): number {
  let saved = memory.get(slug);
  if (saved === undefined) {
    try {
      saved = Number(localStorage.getItem(PREFIX + slug));
    } catch {
      saved = 0;
    }
  }
  return Number.isInteger(saved) && saved > 0 ? Math.min(saved, screens - 1) : 0;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Null on the server, where the saved place is unknown. */
export function usePlace(slug: string, screens: number): [number | null, (to: number) => void] {
  const place = useSyncExternalStore(
    subscribe,
    () => read(slug, screens),
    () => null,
  );
  const go = (to: number) => {
    memory.set(slug, to);
    try {
      localStorage.setItem(PREFIX + slug, String(to));
    } catch {}
    listeners.forEach((l) => l());
  };
  return [place, go];
}
