import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 3, lesson 2 in the interactive player: "The message that stayed old".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the cache lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/caches-and-coherency/play");
  await expect(title(page)).toHaveText("The message that stayed old");
  await page.getByRole("button", { name: "Start" }).click();

  const caption = page.getByTestId("film-caption");
  const step = page.getByTestId("step");
  const choice = page.getByTestId("choice-result");

  await expect(title(page)).toHaveText("The answer it already had");
  await tapNext(page, 2);
  await expect(page.locator("svg .new")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);
  await expect(caption).toContainText("never looked there");
  await next(page).click();

  // Read, message, read: old. Invalidate, read: new.
  await expect(title(page)).toHaveText("Throw the copy away");
  const result = page.getByTestId("stale-result");
  const read = page.getByTestId("stale-read");
  await read.click();
  await expect(result).toContainText("0x0200 from memory");
  await page.getByTestId("stale-arrive").click();
  await read.click();
  await expect(result).toContainText("That's old.");
  await page.getByTestId("stale-invalidate").click();
  await expect(page.getByTestId("place-Cache")).toContainText("no copy");
  await read.click();
  await expect(result).toContainText("0x1000 from memory");
  await next(page).click();

  await expect(title(page)).toHaveText("Where does it go?");
  await page.getByTestId("choice-wrong").first().click();
  await expect(choice).toContainText("Too late");
  await page.getByTestId("choice-wrong").last().click();
  await expect(choice).toContainText("Old both times");
  await page.getByTestId("choice-right").click();
  await expect(choice).toContainText("Reads 0x1000");
  await next(page).click();

  await expect(title(page)).toHaveText("Same buffer, one more trap");
  await tapNext(page, 3);
  await expect(page.locator("svg .gone")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(caption).toContainText("went backwards");
  await expect(page.locator("svg .back")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Save the counter");
  await page.getByTestId("choice-wrong").first().click();
  await expect(choice).toContainText("whole lines");
  await page.getByTestId("choice-wrong").last().click();
  await expect(choice).toContainText("only in the cache");
  await page.getByTestId("choice-right").click();
  await expect(choice).toContainText("Saved");
  await next(page).click();

  await expect(title(page)).toHaveText("The whole receive");
  await tapNext(page, 4);
  await expect(step).toContainText("ahead of time");
  await tapNext(page, 1);
  await expect(step).toContainText("copies the whole image");
  await next(page).click();

  await expect(title(page)).toHaveText("Sending goes the other way");
  await tapNext(page, 3);
  await expect(step).toContainText("throw our answer away");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("fill whole lines");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
