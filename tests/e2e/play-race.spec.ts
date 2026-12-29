import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 2 lesson 5 in the interactive player: "The bug that hid when you looked".
const PLAY = "/lessons/concurrency-bug-debugging/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play week 2 lesson 5 from context to the lesson check", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("The bug that hid when you looked");
  await expect(page.getByRole("main")).toContainText("Buffer pool");
  await page.getByRole("button", { name: "Start" }).click();

  // One thread at a time is fine. Both checks before a mark is the bug.
  await expect(title(page)).toHaveText("Make it happen");
  const a = page.getByRole("button", { name: "A: next line" });
  const b = page.getByRole("button", { name: "B: next line" });
  const result = page.getByTestId("schedule-result");
  const buffers = page.getByTestId("buffers").getByRole("listitem");
  await a.click();
  await expect(result).toContainText("A found buffer 2 free, but hasn't marked it yet");
  await a.click();
  await expect(result).toContainText("it will see that it's in use");
  await expect(a).toBeDisabled();
  await b.click();
  await b.click();
  await expect(result).toContainText("No bug this time: A got buffer 2 and B got buffer 3");
  await expect(buffers.nth(3)).toContainText("B");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(buffers.nth(2)).toContainText("free");
  await a.click();
  await b.click();
  await expect(result).toContainText("The bug is now certain");
  await a.click();
  await expect(result).toContainText("already checked");
  await b.click();
  await expect(result).toContainText("Both threads got buffer 2");
  await expect(buffers.nth(2)).toContainText("A and B");
  await next(page).click();

  await expect(title(page)).toHaveText("Make it happen often");
  const rate = page.getByTestId("window-result");
  for (const [name, text] of [
    ["Nothing", "1 to 4 of 10,000"],
    ["sched_yield()", "47 to 272 of 10,000"],
    ["100 µs delay", "9,992 to 9,994 of 10,000"],
  ]) {
    const choice = page.getByRole("button", { name, exact: true });
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(rate).toContainText(text);
  }
  await expect(page.getByRole("main")).toContainText("you guessed the wrong place");
  await next(page).click();

  await expect(title(page)).toHaveText("Let a tool find it");
  await expect(page.getByTestId("thread")).toContainText("buffer 2");
  await expect(page.getByTestId("step")).toContainText("data race");
  await tapNext(page, 2);
  await expect(page.getByTestId("step")).toContainText("used[2]");
  await next(page).click();
  await expect(page.getByTestId("step")).toContainText("the images came out right");
  await expect(page.getByText("the bug doesn't have to happen")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("One thread at a time");
  await next(page).click();
  await expect(page.getByTestId("step")).toContainText("So B waits here");
  await tapNext(page, 3);
  await expect(page.getByTestId("step")).toContainText("B goes on to buffer 3");
  await next(page).click();

  await expect(title(page)).toHaveText("Close the window");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still broken");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Only hidden");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("One owner each");
  await next(page).click();

  await expect(title(page)).toHaveText("Same pool, one more trap");
  await expect(page.getByRole("main")).toContainText("backtrace");
  await tapNext(page, 3);
  await expect(page.getByTestId("step")).toContainText("The owner is A itself");
  await next(page).click();
  await expect(page.getByText("a lock that only A can release")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Get it moving again");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still hangs");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("The first bug is back");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Runs, one owner each");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await expect(page.getByRole("main")).toContainText("once a week");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("delay still in");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
