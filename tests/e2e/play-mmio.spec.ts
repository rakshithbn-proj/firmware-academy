import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Lesson 3 in the interactive player: "The engine that was always busy".
const PLAY = "/lessons/volatile-and-mmio/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play lesson 3 from context to the lesson check", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("The engine that was always busy");
  await expect(page.getByRole("main")).toContainText("copy engine");
  await page.getByRole("button", { name: "Start" }).click();

  // Every look moves time on one step, and the fifth finds the engine idle.
  await expect(title(page)).toHaveText("Tap to look");
  const look = page.getByTestId("look");
  const result = page.getByTestId("look-result");
  await expect(look).toHaveText("Look");
  await look.click();
  await expect(result).toHaveText("Look 1: still busy. Look again.");
  for (let i = 0; i < 4; i++) await look.click();
  await expect(result).toContainText("You looked 5 times");
  await expect(page.getByRole("list", { name: /^You:/ })).toHaveText("busybusybusybusyidle");
  await look.click();
  await expect(result).toContainText("It looked once, noted busy", { timeout: 15_000 });
  await expect(page.getByRole("list", { name: /^Compiled code:/ })).toHaveText("busynotenotenotenotenote");
  await next(page).click();

  await expect(title(page)).toHaveText("Why it stopped looking");
  await expect(page.getByTestId("thread")).toContainText("0x00000001");
  await expect(page.getByTestId("step")).toContainText("MMIO");
  await tapNext(page, 4);
  await expect(page.getByTestId("step")).toContainText("the real register changes to 0");
  await expect(page.getByText("no reason to read it twice")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Tell it to look every time");
  await expect(page.getByTestId("step")).toContainText("before the star");
  await tapNext(page, 3);
  await expect(page.getByTestId("step")).toContainText("the next lw sees it");
  await next(page).click();

  await expect(title(page)).toHaveText("Make it look every time");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Works by luck");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Hangs");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Looks every time");
  await next(page).click();

  await expect(title(page)).toHaveText("Same engine, one more trap");
  await expect(page.getByRole("main")).toContainText("Linux driver");
  await next(page).click();
  await expect(page.getByTestId("step")).toContainText("all ones");
  await expect(page.getByText("0xFFFFFFFF")).toBeVisible();
  await tapNext(page, 3);
  await expect(page.getByTestId("step")).toContainText("our engine is stuck");
  await expect(page.getByText("It still needs a way to give up.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the loop you'd ship");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Hangs");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Gives up in time");
  await next(page).click();

  await expect(title(page)).toHaveText("Resetting the engine");
  await expect(page.getByText("Picture 1 of 6")).toBeVisible();
  await tapNext(page, 3);
  await expect(page.getByTestId("film-caption")).toContainText("a reset of only 1 µs");
  await expect(page.locator("svg .short")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);
  await expect(page.getByTestId("film-caption")).toContainText("full reset");
  await expect(page.locator("svg .enough")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await expect(page.getByRole("main")).toContainText("What does volatile do");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("never wait without a timeout");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
