import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { playLessons } from "../../src/lib/play";
import { login } from "./helpers";

// The interactive lesson player (ADR-060), with lesson 1: "The address that jumped".
const SLUG = "integer-types-and-promotion";
const PLAY = `/lessons/${SLUG}/play`;
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

/** From any picture, tap Next until the film is over. */
async function watchFilm(page: Page) {
  for (let i = 0; i < 6; i++) await next(page).click();
}

async function fitsAndPassesAxe(page: Page, where: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `${where} scrolls sideways`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].target}`), where).toEqual([]);
}

test.beforeEach(async ({ page }) => login(page));

test("play the lesson from context to the lesson check", async ({ page }) => {
  await page.goto(`/lessons/${SLUG}`);
  await page.getByTestId("play-lesson").click();
  await expect(page).toHaveURL(PLAY);
  await expect(title(page)).toHaveText("The address that jumped");
  await expect(page.getByRole("main")).toContainText("Where you are");
  await page.getByRole("button", { name: "Start" }).click();

  // The film waits for Next on every picture, and Back goes to the one before.
  await expect(title(page)).toHaveText("It worked in every test");
  await page.getByRole("button", { name: "Context" }).click();
  await expect(page.getByRole("dialog")).toContainText("Words you need");
  await page.getByRole("button", { name: "Back to the lesson" }).click();
  await next(page).click();
  await expect(page.getByText("Picture 2 of 6")).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByText("Picture 1 of 6")).toBeVisible();
  await watchFilm(page);

  // Slide across 2 GB and back.
  const slider = page.getByTestId("address-slider");
  await slider.fill("511");
  await expect(page.getByTestId("driver-address")).toHaveText("0x000000007FC01000");
  await slider.fill("512");
  await expect(page.getByTestId("driver-address")).toHaveText("0xFFFFFFFF80001000");
  await slider.fill("511");
  await expect(page.getByText("when the top byte reaches")).toBeVisible();
  await next(page).click();

  for (let i = 0; i < 4; i++) await next(page).click();
  await expect(page.getByText("The int in the middle could.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("A middle that can't be negative");
  for (let i = 0; i < 3; i++) await next(page).click();
  await expect(page.getByText("0x0000000080001000")).toBeVisible();
  await next(page).click();

  // Wrong choices explain themselves and can be changed.
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Too late");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Fixed");
  await next(page).click();

  await expect(title(page)).toHaveText("Same image, one more trap");
  await expect(page.getByTestId("thread")).toContainText("0x80001000");
  for (let i = 0; i < 4; i++) await next(page).click();
  await expect(page.getByText("widen before adding")).toBeVisible();
  await next(page).click();

  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("before the shift");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});

test("each film picture plays, then holds until you tap Next", async ({ page }) => {
  await page.goto(PLAY);
  await page.getByRole("button", { name: "Start" }).click();
  const image = page.locator("svg .image");
  await next(page).click();
  await next(page).click();
  await expect(image).toHaveAttribute("transform", /-62\)/); // the image has risen to 2 GB
  await page.waitForTimeout(3000);
  await expect(page.getByText("Picture 3 of 6")).toBeVisible();
  for (let i = 0; i < 3; i++) await next(page).click();
  await expect(page.getByTestId("film-caption")).toContainText("where did all those Fs come from?");
  await expect(page.locator("svg .address2")).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Watch again" }).click();
  await expect(page.getByText("Picture 6 of 6")).toBeVisible();
});

test("with reduced motion each picture is shown finished", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(PLAY);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("button", { name: "Watch again" })).toBeHidden();
  await next(page).click();
  expect(await page.locator("svg .good").evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
});

test("leaving keeps your place, and a saved place past the end still opens", async ({ page }) => {
  await page.goto(PLAY);
  await page.getByRole("button", { name: "Start" }).click();
  await watchFilm(page);
  await expect(title(page)).toHaveText("Find where it breaks");
  await page.goto("/");
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("Find where it breaks");

  await page.evaluate((k) => localStorage.setItem(k, "99"), `fa-play-${SLUG}`);
  await page.reload();
  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(title(page)).toHaveText("The address that jumped");
});

test("a lesson without a script has no player, and signed-out visitors go to sign-in", async ({ page, context }) => {
  expect((await page.goto("/lessons/dma/play"))?.status()).toBe(404);
  await page.goto("/lessons/dma");
  await expect(page.getByTestId("play-lesson")).toHaveCount(0);
  await context.clearCookies();
  await page.goto(PLAY);
  await expect(page).toHaveURL(/\/login/);
});

test("the player opens offline after a track download", async ({ page, context }) => {
  await page.goto("/downloads");
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await page.reload();
  const track = page.getByTestId("download-embedded-c");
  await track.getByTestId("download-track").click();
  await expect(track.getByTestId("download-status")).toContainText("Available offline");
  await context.setOffline(true);
  await page.goto(PLAY);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByTestId("film")).toHaveAttribute("data-scene", "0");
});

for (const lesson of playLessons)
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${lesson.slug}: every screen fits a 360 px phone and passes axe (${colorScheme})`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width: 360, height: 640 });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(`/lessons/${lesson.slug}/play`);
      const bar = page.getByRole("progressbar");
      for (const [i, screen] of lesson.screens.entries()) {
        const now = String(i + 1);
        await expect(bar).toHaveAttribute("aria-valuenow", now);
        if (screen.kind === "fix") await page.getByTestId("choice-wrong").first().click();
        await fitsAndPassesAxe(page, `screen ${now}`);
        if (screen.kind === "aloud") break;
        // Next walks through the screen's own steps before it leaves the screen.
        for (let n = 0; n < 12 && (await bar.getAttribute("aria-valuenow")) === now; n++) {
          await page.getByRole("button", { name: i ? "Next" : "Start", exact: true }).click();
          if (screen.kind !== "context" && (await bar.getAttribute("aria-valuenow")) === now)
            await fitsAndPassesAxe(page, `screen ${now}, step ${n + 2}`);
        }
      }
    });
  }
