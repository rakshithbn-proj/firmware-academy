import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 4, lesson 3 in the interactive player: "The crash that left a note".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the HardFault lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/hardfault-analysis/play");
  await expect(title(page)).toHaveText("The crash that left a note");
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

  await expect(title(page)).toHaveText("The address that wasn't there");
  await next(page).click();
  await expect(page.locator("svg .five")).toHaveCSS("opacity", "1");
  await tapNext(page, 3);
  await expect(page.locator("svg .noted")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Read the note");
  await tapNext(page, 3);
  await expect(step).toContainText("program counter");
  await next(page).click();

  await expect(title(page)).toHaveText("What was in the pointer?");
  await answer("0x2000040C", "0x18", "null pointer");

  await expect(title(page)).toHaveText("From the number to the line");
  await tapNext(page, 3);
  await expect(step).toContainText("nobody checked");
  await next(page).click();

  await expect(title(page)).toHaveText("Save the note, then restart");
  await tapNext(page, 4);
  await expect(step).toContainText("sends the note");
  await next(page).click();

  await expect(title(page)).toHaveText("Same station, one more trap");
  await tapNext(page, 3);
  await expect(page.locator("svg .noted")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Read the second note");
  await answer("not to trust the PC", "isn't set this time", "write buffer off");

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("The core leaves evidence");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
