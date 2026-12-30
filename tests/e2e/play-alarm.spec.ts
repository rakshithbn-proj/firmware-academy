import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 3, lesson 4 in the interactive player: "The alarm that had to wait".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the interrupt latency lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/interrupt-latency/play");
  await expect(title(page)).toHaveText("The alarm that had to wait");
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

  await expect(title(page)).toHaveText("Fast, and then not");
  await tapNext(page, 1);
  await expect(page.locator("svg .good")).toHaveCSS("opacity", "1");
  await tapNext(page, 3);
  await expect(page.locator("svg .t-late")).toHaveCSS("opacity", "1");
  await next(page).click();

  // Before, at the start of the closed part, near its end, and after it.
  await expect(title(page)).toHaveText("Move the alarm");
  const wait = page.getByTestId("alarm-wait");
  const result = page.getByTestId("alarm-result");
  await expect(wait).toContainText("0.07 µs");
  await wait.click();
  for (const [at, us, says] of [
    ["500", "20.07 µs", "Too late"],
    ["1500", "10.07 µs", "Too late"],
    ["2200", "3.07 µs", "by luck"],
    ["2700", "0.07 µs", "at once"],
  ]) {
    await page.getByTestId("alarm-slider").fill(at);
    await expect(wait).toContainText(us);
    await expect(result).toContainText(says);
    await wait.click(); // a tap that does nothing, so the pictures show each position
  }
  await next(page).click();

  await expect(title(page)).toHaveText("Promise a number");
  await answer("shortest", "average", "just after interrupts go off");

  await expect(title(page)).toHaveText("Copy, open, then work");
  await tapNext(page, 3);
  await expect(step).toContainText("starts at once");
  await next(page).click();

  await expect(title(page)).toHaveText("Same alarm, one more trap");
  await tapNext(page, 3);
  await expect(page.locator("svg .t-late")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.locator("svg .t-quick")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("A new neighbour");
  await answer("up to 40 µs", "Equals don't interrupt", "The alarm goes first");

  await expect(title(page)).toHaveText("Add it up");
  await tapNext(page, 4);
  await expect(step).toContainText("thousands of times");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("not the average");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
