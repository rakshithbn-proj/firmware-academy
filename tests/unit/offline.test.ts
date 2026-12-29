import { describe, expect, it } from "vitest";
import { assetUrls, trackOfflinePages } from "@/lib/offline";

describe("offline helpers", () => {
  it("extracts unique same-origin static assets from page HTML", () => {
    const html = `<link rel="stylesheet" href="/_next/static/css/app.css"/><script src="/_next/static/chunks/a.js" async></script>
      <script src="/_next/static/chunks/a.js"></script><link rel="preload" href="/_next/static/media/font.woff2?v=1"/>
      <script src="https://cdn.example.com/_next/static/x.js"></script><img src="/icons/icon-192.png"/>`;
    expect(assetUrls(html)).toEqual(["/_next/static/css/app.css", "/_next/static/chunks/a.js", "/_next/static/media/font.woff2"]);
  });

  it("lists a track overview plus only written lessons", () => {
    expect(trackOfflinePages({ slug: "t", title: "T" }, [{ slug: "a", title: "A", hasContent: false }])).toEqual([]);
    expect(
      trackOfflinePages({ slug: "t", title: "T" }, [
        { slug: "a", title: "A", hasContent: true },
        { slug: "b", title: "B", hasContent: false },
      ]),
    ).toEqual([
      { url: "/tracks/t", title: "T — overview" },
      { url: "/lessons/a", title: "A" },
    ]);
  });

  it("saves the player page of a lesson that has one", () => {
    const slug = "integer-types-and-promotion";
    expect(trackOfflinePages({ slug: "t", title: "T" }, [{ slug, title: "I", hasContent: true }]).map((p) => p.url)).toEqual([
      "/tracks/t",
      `/lessons/${slug}`,
      `/lessons/${slug}/play`,
    ]);
  });
});
