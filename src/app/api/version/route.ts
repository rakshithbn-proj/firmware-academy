import { buildInfo } from "@/lib/version";

export const dynamic = "force-dynamic";

/**
 * Which commit is this server running? Public on purpose (the repository is public, the SHA is not a
 * secret): deploy/deploy.sh, the installer and the uptime workflow compare it with the commit they
 * expect. No database access, no user data.
 */
export function GET() {
  return Response.json(buildInfo(), { headers: { "Cache-Control": "no-store" } });
}
