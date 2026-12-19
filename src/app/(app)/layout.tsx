import { BottomNav } from "@/components/bottom-nav";
import { requireSession } from "@/lib/auth/session";
import { dueCount } from "@/lib/db/queries/flashcards";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const due = await dueCount();
  return (
    <div className="pt-safe min-h-dvh">
      <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-28">{children}</main>
      <BottomNav dueCount={due} />
    </div>
  );
}
