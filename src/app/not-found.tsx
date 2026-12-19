import Link from "next/link";

export default function NotFound() {
  return (
    <main className="pt-safe flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-5xl font-bold text-accent">404</p>
      <h1 className="text-lg font-semibold">Page not found</h1>
      <Link href="/" className="btn-primary mt-2">
        Go home
      </Link>
    </main>
  );
}
