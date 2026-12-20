/* Firmware Academy service worker — hand-written, no build step (see docs/DECISIONS.md ADR-006).
 *
 * Strategy
 *  - Precache: offline page + icons.
 *  - /_next/static/*: cache-first (content-hashed, immutable).
 *  - Page navigations: network-first, falling back to the cached copy, then /offline.
 *    Successful navigations are cached so visited lessons can be read offline.
 *  - Downloads: pages the user downloads (Offline page) are written by the page itself into
 *    fa-downloads-v1, which is never trimmed; the navigation fallback finds them there too.
 *  - Never cache /api/*, server actions (POST) or non-GET requests.
 */
const VERSION = "v1";
const STATIC_CACHE = `fa-static-${VERSION}`;
const PAGE_CACHE = `fa-pages-${VERSION}`;
const DOWNLOAD_CACHE = "fa-downloads-v1";
const PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"];
const MAX_PAGES = 60;

/** Cache the offline page's own scripts and styles too, so its downloads list works offline. */
async function precache() {
  const cache = await caches.open(STATIC_CACHE);
  await cache.addAll(PRECACHE);
  const offline = await cache.match("/offline");
  if (!offline) return;
  const html = await offline.text();
  const assets = new Set();
  for (const m of html.matchAll(/(?:href|src)="(\/_next\/static\/[^"?#]+)[^"]*"/g)) assets.add(m[1]);
  await Promise.all([...assets].map((a) => cache.add(a).catch(() => {})));
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC_CACHE, PAGE_CACHE, DOWNLOAD_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // React Server Component payloads for client navigations: let the network handle them.
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          // Only cache real pages, not redirects to /login.
          if (res.ok && !res.redirected && url.pathname !== "/login") {
            const copy = res.clone();
            caches
              .open(PAGE_CACHE)
              .then((c) => c.put(request, copy))
              .then(() => trimCache(PAGE_CACHE, MAX_PAGES));
          }
          return res;
        })
        .catch(
          async () =>
            (await caches.match(request, { ignoreVary: true, ignoreSearch: false })) ||
            (await caches.match(url.pathname, { ignoreVary: true })) ||
            (await caches.match("/offline")) ||
            Response.error(),
        ),
    );
  }
});
