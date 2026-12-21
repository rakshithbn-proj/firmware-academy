import { BottomNav } from "@/components/bottom-nav";
import { OutboxSync } from "@/components/outbox-sync";
import { requireSession } from "@/lib/auth/session";
import { dueCount } from "@/lib/db/queries/flashcards";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const due = await dueCount();
  return (
    <div className="pt-safe min-h-dvh lg:pl-60">
      <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-28 lg:max-w-4xl lg:px-8 lg:pt-8 lg:pb-12">
        <OutboxSync />
        {children}
      </main>
      <BottomNav dueCount={due} />
    </div>
  );
}
