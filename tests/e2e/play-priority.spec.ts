import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 2, lesson 4 in the interactive player: "The urgent task that had to wait".
const PLAY = "/lessons/priority-inversion/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the priority inversion lesson from context to the lesson check", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("The urgent task that had to wait");
  await expect(page.getByRole("main")).toContainText("Three tasks share that core");
  await page.getByRole("button", { name: "Start" }).click();

  // Wrong taps say why and change nothing. Following the rule still makes Guard late.
  await expect(title(page)).toHaveText("Be the scheduler");
  const [guard, copy, log] = ["Guard", "Copy", "Log"].map((t) => page.getByTestId(`task-${t}`));
  const board = page.getByTestId("schedule");
  const result = page.getByTestId("schedule-result");
  await guard.click();
  await expect(result).toContainText("Not Guard. It's asleep");
  await expect(board).toContainText("0 ms · Lock: free");
  await log.click();
  await expect(result).toContainText("Guard wakes up");
  await log.click();
  await expect(result).toContainText("so is Guard, and Guard is more urgent");
  await guard.click();
  await expect(guard).toContainText("Waits for the lock");
  await guard.click();
  await expect(result).toContainText("A waiting task isn't ready");
  await log.click();
  await expect(result).toContainText("Copy wakes up");
  await copy.click();
  await expect(board).toContainText("14 ms · Lock: Log has it");
  await copy.click();
  await expect(result).toContainText("It has finished its work.");
  await log.click();
  await expect(result).toContainText("Guard gets it 14 ms after asking");
  await expect(board).toContainText("15 ms · Lock: Guard has it");
  await page.getByTestId("schedule-again").click();
  await expect(board).toContainText("0 ms · Lock: free");
  await next(page).click();

  await expect(title(page)).toHaveText("Who was Guard waiting for?");
  await expect(page.getByTestId("thread")).toContainText("can wait only 10 ms");
  await expect(page.getByTestId("step")).toContainText("binary semaphore");
  await tapNext(page, 4);
  await expect(page.getByTestId("step")).toContainText("This is priority inversion.");
  await expect(page.getByText("Mars Pathfinder")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Get Guard the lock in time");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still 14 ms");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Rarer, not gone");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("In time: 2 ms");
  await next(page).click();

  await expect(title(page)).toHaveText("Lend it the priority");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  await next(page).click();
  await expect(page.getByTestId("film-caption")).toContainText("lends Guard's priority to Log");
  await tapNext(page, 2);
  await expect(page.getByTestId("film-caption")).toContainText("2 ms after asking");
  await expect(page.locator("svg .got-text")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.getByTestId("film-caption")).toContainText("Copy's 12 ms don't count any more");
  await expect(page.locator("svg .before-text")).toHaveText("14 ms");
  await expect(page.locator("svg .now-text")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Same tasks, one more trap");
  await expect(page.getByTestId("film-caption")).toContainText("a second lock, for flash");
  await tapNext(page, 3);
  await expect(page.getByTestId("film-caption")).toContainText("That's a deadlock");
  await expect(page.locator("svg .stuck")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Get them unstuck");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still stuck");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("No deadlock");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await expect(page.getByRole("main")).toContainText("What is priority inversion");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("same order");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
