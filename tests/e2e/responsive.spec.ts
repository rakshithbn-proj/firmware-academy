import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// PW-15: every main page at 360 px, Pixel 7 and 1280 px: no sideways scrolling, the right navigation
// for the width, and no serious or critical axe violations (WCAG 2.1 A/AA rules).
// Read-only, so it can run in every viewport project against the same test database (ADR-036).

const PAGES = [
  "/",
  "/tracks",
  "/tracks/embedded-c",
  "/lessons/dma",
  "/coverage",
  "/search?q=dma",
  "/practice",
  "/review",
  "/exercises",
  "/exercises/field-insert-extract",
  "/interview",
  "/interview/stories",
  "/interview/stories/practice?q=failure.1",
  "/plan",
  "/studio",
  "/tutor",
  "/more",
  "/debug",
  "/library",
  "/explore",
  "/downloads",
  "/settings",
];

async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map(
      (v) =>
        `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join("\n    ")}`,
    );
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

for (const path of ["/login", "/login?reset=1"]) {
  test(`${path} fits and has no serious accessibility violations`, async ({ page }) => {
    await page.goto(path);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);
  });
}

test.describe("signed in", () => {
  test.beforeEach(async ({ page }) => login(page));

  for (const path of PAGES) {
    test(`${path} fits the viewport, shows the right navigation and passes axe`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      expect(await horizontalOverflow(page), "page scrolls sideways").toBeLessThanOrEqual(0);

      const wide = (page.viewportSize()?.width ?? 0) >= 1024;
      const tabs = page.getByRole("navigation", { name: "Main" });
      await expect(tabs).toBeVisible({ visible: !wide });
      await expect(page.getByRole("navigation", { name: "Sidebar" })).toBeVisible({ visible: wide });

      expect(await seriousViolations(page)).toEqual([]);
    });
  }
});
