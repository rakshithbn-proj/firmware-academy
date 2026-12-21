import { githubBlobUrl, type RepoLicense } from "@/lib/github/source";

/**
 * Attribution for code shown from GitHub (PW-19): the repository's licence at the pinned commit,
 * and the file's own SPDX tag when it has one. Facts as GitHub reports them, not legal advice.
 */
export function LicenceNote({
  owner,
  repo,
  sha,
  licence,
  fileSpdx,
}: {
  owner: string;
  repo: string;
  sha: string;
  licence: RepoLicense | null;
  fileSpdx?: string | null;
}) {
  const source = (
    <>
      {owner}/{repo} at <code className="text-xs">{sha.slice(0, 12)}</code>
    </>
  );
  return (
    <div className="mb-4 text-xs text-muted" data-testid="licence-note">
      <p data-testid="repo-licence">
        {licence === null ? (
          <>Code from {source}. Its licence could not be checked right now; see the repository before reusing it.</>
        ) : licence.kind === "spdx" ? (
          <>
            Code from {source}, licensed{" "}
            <a href={githubBlobUrl(owner, repo, sha, licence.path)} target="_blank" rel="noreferrer" className="text-accent underline">
              {licence.name} ({licence.spdx})
            </a>
            .
          </>
        ) : licence.kind === "unidentified" ? (
          <>
            Code from {source}. Licence file:{" "}
            <a href={githubBlobUrl(owner, repo, sha, licence.path)} target="_blank" rel="noreferrer" className="text-accent underline">
              {licence.path}
            </a>{" "}
            (not identified automatically; read it before reusing code).
          </>
        ) : (
          <>Code from {source}. No licence file at this commit, so default copyright applies: read and link, don&apos;t copy.</>
        )}
      </p>
      {fileSpdx && (
        <p className="mt-1" data-testid="file-spdx">
          This file declares <code className="text-xs">SPDX-License-Identifier: {fileSpdx}</code>.
        </p>
      )}
    </div>
  );
}
