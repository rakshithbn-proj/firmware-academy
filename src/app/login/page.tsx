import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { hasValidSession } from "@/lib/auth/session";
import { safeNext } from "@/lib/auth/redirect";
import { LoginForm } from "./login-form";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  if (await hasValidSession()) redirect(safeNext(typeof next === "string" ? next : undefined));
  return (
    <main className="pt-safe flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Icon name="chip" className="size-8" />
          </div>
          <h1 className="text-2xl font-bold">Firmware Academy</h1>
          <p className="text-sm text-muted">Private learning space</p>
        </div>
        <div className="card">
          {reset ? <ResetForm /> : <LoginForm next={typeof next === "string" ? next : undefined} />}
        </div>
      </div>
    </main>
  );
}
