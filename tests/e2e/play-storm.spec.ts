import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 3, lesson 5 in the interactive player: "The handler that never let go".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the interrupt storm lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/nvic-and-isrs/play");
  await expect(title(page)).toHaveText("The handler that never let go");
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

  await expect(title(page)).toHaveText("It asks until it's answered");
  await tapNext(page, 2);
  await expect(page.locator("svg .got")).toHaveCSS("opacity", "1");
  await expect(page.locator("svg .asking")).toHaveCSS("opacity", "0");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("The handler, line by line");
  await tapNext(page, 2);
  await expect(step).toContainText("clears the bit");
  await tapNext(page, 3);

  await expect(title(page)).toHaveText("The bit nobody cleared");
  await tapNext(page, 2);
  await expect(page.locator("svg .st08")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);
  await expect(page.locator("svg .never")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.locator("svg .again")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Stop the storm");
  await answer("doesn't clear the bit", "starts again as soon as it returns", "The storm ends");

  await expect(title(page)).toHaveText("Same handler, one more trap");
  await tapNext(page, 1);
  await expect(step).toContainText("top four bits");
  await tapNext(page, 3);
  await expect(step).toContainText("for you");
  await next(page).click();

  await expect(title(page)).toHaveText("Now the alarm");
  await answer("0x02, kept as 0x00", "0x200, kept as 0x00", "Priority 2");

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("interrupt storm");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
