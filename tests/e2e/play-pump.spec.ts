import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 4, lesson 1 in the interactive player: "The print that hid the bug".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the debugging method lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/debugging-methodology/play");
  await expect(title(page)).toHaveText("The print that hid the bug");
  await page.getByRole("button", { name: "Start" }).click();

  const step = page.getByTestId("step");
  const choice = page.getByTestId("choice-result");
  /** Tap both wrong choices, then the right one, and check what each says. */
  const answer = async (first: string, last: string, right: string) => {
    await page.getByTestId("choice-wrong").first().click();
    await expect(choice).toContainText(first);
    await page.getByTestId("choice-wrong").last().click();
    await expect(choice).toContainText(last);
    await page.getByTestId("choice-right").click();
    await expect(choice).toContainText(right);
    await next(page).click();
  };

  await expect(title(page)).toHaveText("One pass of the loop");
  await tapNext(page, 3);
  await expect(page.locator("svg .alive")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("The print that hid it");
  await tapNext(page, 4);
  await expect(page.locator("svg .kept")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("The last thing it did");
  await tapNext(page, 3);
  await expect(step).toContainText("already come");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("Make it happen");
  const outcome = page.getByTestId("gap-outcome");
  await page.getByTestId("gap-slider").fill("25");
  await expect(page.getByTestId("gap-result")).toContainText("already there");
  await page.getByTestId("gap-slider").fill("31");
  await expect(outcome).toHaveText("Reset");
  await page.getByTestId("gap-fix").click();
  await expect(outcome).toHaveText("No reset");
  await expect(page.getByTestId("gap-result")).toContainText("held back");
  await next(page).click();

  await expect(title(page)).toHaveText("Is it fixed?");
  await answer("two quiet days", "passes with the bug", "That's proof");

  await expect(title(page)).toHaveText("Which change did it?");
  const halve = page.getByTestId("halves-test");
  await expect(halve).toHaveText("Test change 64");
  await halve.click();
  await expect(page.getByTestId("halves-result")).toContainText("passes");
  await halve.click();
  await expect(page.getByTestId("halves-result")).toContainText("resets");
  for (let i = 0; i < 5; i++) await halve.click();
  await expect(page.getByTestId("halves-left")).toHaveText("Change 73");
  await next(page).click();

  await expect(title(page)).toHaveText("Same reset, one more trap");
  await tapNext(page, 3);
  await expect(page.locator("svg .row2")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Change 64 passes");
  await answer("thrown away", "points the other way", "Now a pass counts");

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("depends on timing");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
