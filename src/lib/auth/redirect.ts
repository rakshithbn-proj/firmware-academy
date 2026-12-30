const SITE = "http://this-site.invalid";

/**
 * Only allow same-origin relative paths as post-login redirect targets. Resolved the way a browser does it: it
 * drops tabs and newlines and reads "\\" as "/", so checking the text alone isn't enough.
 */
export function safeNext(next: string | undefined | null): string {
  if (!next?.startsWith("/") || !URL.canParse(next, SITE)) return "/";
  const url = new URL(next, SITE);
  return url.origin === SITE && !url.pathname.startsWith("//") ? next : "/";
}
