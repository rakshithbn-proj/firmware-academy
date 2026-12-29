import { requireSession } from "@/lib/auth/session";

/** Full-screen lessons: signed in like the rest of the app, but without its navigation. */
export default async function PlayLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return children;
}
