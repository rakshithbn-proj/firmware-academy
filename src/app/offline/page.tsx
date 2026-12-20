import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { OfflineLibrary } from "@/components/offline-library";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Offline" };
export const dynamic = "force-static";

// Precached by the service worker and shown when a page isn't available offline.
export default function OfflinePage() {
  return (
    <main className="pt-safe flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <Icon name="offline" className="size-12 text-muted" />
      <h1 className="text-xl font-bold">You&apos;re offline</h1>
      <p className="max-w-xs text-sm text-muted">
        Lessons you&apos;ve opened before are available offline. This page hasn&apos;t been saved yet.
      </p>
      <RetryButton />
      <div className="mt-6 w-full max-w-md">
        <OfflineLibrary emptyText="Download tracks from More → Offline to read them here without a connection." />
      </div>
    </main>
  );
}
