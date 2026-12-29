import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 2, lesson 1 in the interactive player: "The flag that arrived first".
const PLAY = "/lessons/memory-model-and-atomics/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the flag lesson from context to the lesson check", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("The flag that arrived first");
  await expect(page.getByRole("main")).toContainText("Thread A has copied an image");
  await page.getByRole("button", { name: "Start" }).click();

  await expect(title(page)).toHaveText("The flag won the race");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  await tapNext(page, 2);
  await expect(page.getByTestId("film-caption")).toContainText("becomes visible first");
  await expect(page.locator("svg .seen-first")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.getByTestId("film-caption")).toContainText("It gets the old size");
  await expect(page.locator("svg .part")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.getByTestId("film-caption")).toContainText("usually doesn't");
  await expect(page.locator("svg .seen-second")).toHaveCSS("opacity", "1");
  await next(page).click();

  // Looking early is harmless. `ready` alone is the bug, and a late `len` doesn't repair it.
  await expect(title(page)).toHaveText("Be the memory");
  const len = page.getByTestId("write-len");
  const ready = page.getByTestId("write-ready");
  const look = page.getByTestId("b-looks");
  const result = page.getByTestId("flag-result");
  const seen = page.getByTestId("flag-seen");
  const again = page.getByRole("button", { name: "Start again" });
  await look.click();
  await expect(result).toContainText("Too early, no harm");
  await ready.click();
  await expect(ready).toHaveAttribute("aria-pressed", "true");
  await look.click();
  await expect(result).toContainText("That's the bug");
  await expect(seen).toContainText("wrong size");
  await len.click();
  await expect(result).toContainText("Too late: B already used 0x0200");
  await expect(seen).toContainText("wrong size");
  await again.click();
  await expect(seen).toContainText("nothing");
  await ready.click();
  await len.click();
  await look.click();
  await expect(result).toContainText("A moment earlier");

  // With the pair on, `ready` has to wait for `len`.
  await page.getByTestId("pair").click();
  await expect(page.getByTestId("pair")).toHaveAttribute("aria-pressed", "true");
  await ready.click();
  await expect(result).toContainText("it can't become visible before len");
  await expect(ready).toHaveAttribute("aria-pressed", "false");
  await len.click();
  await ready.click();
  await look.click();
  await expect(result).toContainText("no order gives B the old one");
  await expect(seen).toContainText("right size");
  await next(page).click();

  await expect(title(page)).toHaveText("What the pair promises");
  await expect(page.getByTestId("thread")).toContainText("0x1000");
  await next(page).click();
  await expect(page.getByTestId("step")).toContainText("release");
  await tapNext(page, 2);
  await expect(page.getByTestId("step")).toContainText("may read len early");
  await expect(page.getByRole("main").getByText("0x0200")).toBeVisible();
  await next(page).click();
  await expect(page.getByText("It takes both.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the fix");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Works by luck");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still the old size");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Always the new size");
  await next(page).click();

  await expect(title(page)).toHaveText("Same message, one more trap");
  await expect(page.getByTestId("step")).toContainText("promises nothing about len");
  await tapNext(page, 3);
  await expect(page.getByTestId("step")).toContainText("store-release");
  await next(page).click();
  await expect(page.getByTestId("step")).toContainText("x86 keeps stores in order");
  await expect(page.getByText("The core never hears about it.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the review comment");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Ships the bug");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still broken on Arm");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Fixed");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await expect(page.getByRole("main")).toContainText("difference between volatile and atomic");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("smp_store_release()");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
