// Build identity. GIT_SHA is baked into the production image at build time (Dockerfile ARG/ENV,
// passed by deploy/deploy.sh), so the live site can say which commit it runs (PW-02).
const SHA = /^[0-9a-f]{7,40}$/;

export type BuildInfo = { sha: string; shortSha: string };

/** Pure: normalises a raw GIT_SHA value; anything that is not a hex commit id becomes "unknown". */
export function buildInfo(raw: string | undefined = process.env.GIT_SHA): BuildInfo {
  const v = (raw ?? "").trim().toLowerCase();
  if (!SHA.test(v)) return { sha: "unknown", shortSha: "unknown" };
  return { sha: v, shortSha: v.slice(0, 7) };
}
