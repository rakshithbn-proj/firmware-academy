import { expect, test } from "@playwright/test";
import { login } from "./helpers";

// PW-12: /search runs the local BM25 index over every lesson section (no AI) and links each hit to
// the section's anchor.

test.beforeEach(async ({ page }) => login(page));

test("search from the Learn tab finds a lesson section and opens it at the anchor", async ({ page }) => {
  await page.goto("/tracks");
  await page.getByTestId("search-link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Search" })).toBeVisible();

  await page.getByTestId("search-input").fill("priority inversion");
  await page.getByTestId("search-submit").click();
  await expect(page).toHaveURL(/\/search\?q=priority\+inversion$/);
  await expect(page.getByTestId("search-count")).toContainText("priority inversion");

  const first = page.getByTestId("search-hit").first();
  await expect(first).toContainText(/priority inversion/i);
  const href = await first.getAttribute("href");
  expect(href).toMatch(/^\/lessons\/[a-z0-9-]+(#[a-z0-9-]+)?$/);
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
});

test("a query with no matches says so, and a markup-like query is shown as text", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("<b>zzqxv</b>"));
  await expect(page.getByTestId("search-empty")).toContainText("No sections match “<b>zzqxv</b>”");
  await expect(page.getByTestId("search-input")).toHaveValue("<b>zzqxv</b>");
  await expect(page.locator("b", { hasText: "zzqxv" })).toHaveCount(0);
});

test("search is reachable from More", async ({ page }) => {
  await page.goto("/more");
  await page.getByRole("link", { name: /Search lessons/ }).click();
  await expect(page).toHaveURL(/\/search$/);
});

test("an exact kernel API name ranks the lesson that teaches it first", async ({ page }) => {
  // Roadmap Phase 2 acceptance: "dma_map_single" returns linux-dma-api first.
  await page.goto("/search?q=dma_map_single");
  await expect(page.getByTestId("search-hit").first()).toHaveAttribute("href", /^\/lessons\/linux-dma-api(#|$)/);
});
