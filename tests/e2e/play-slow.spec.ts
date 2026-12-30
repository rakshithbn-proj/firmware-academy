import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 4, lesson 4 in the interactive player: "The slow part nobody suspected".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the profiling lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/performance-profiling/play");
  await expect(title(page)).toHaveText("The slow part nobody suspected");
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

  await expect(title(page)).toHaveText("Look, again and again");
  await tapNext(page, 3);
  await expect(page.locator("svg .widest")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("What could you win?");
  for (const [name, left] of [["clean", "103 ms"], ["checksum", "71 ms"], ["strlen", "63 ms"]]) {
    await page.getByTestId(`win-${name}`).click();
    await expect(page.getByTestId("win-left")).toHaveText(left);
    await expect(page.getByTestId("win-result")).toContainText(left);
  }
  await next(page).click();

  await expect(title(page)).toHaveText("Why strlen is so busy");
  await tapNext(page, 2);
  await expect(step).toContainText("four million");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("What next?");
  await answer("win 7 ms", "measure again", "in second place");

  await expect(title(page)).toHaveText("Same report, one more trap");
  await tapNext(page, 3);
  await expect(page.locator("svg .samples")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("The missing 173 ms");
  await answer("would still take 173 ms", "none of the waiting", "one by one");

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("working or waiting");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
