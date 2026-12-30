import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 3, lesson 1 in the interactive player: "The sort that made it faster".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the microarchitecture lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/cpu-microarchitecture/play");
  await expect(title(page)).toHaveText("The sort that made it faster");
  await page.getByRole("button", { name: "Start" }).click();

  const caption = page.getByTestId("film-caption");
  const step = page.getByTestId("step");
  const result = page.getByTestId("choice-result");

  await expect(title(page)).toHaveText("Guess, and keep going");
  await tapNext(page, 3);
  await expect(page.locator("svg .right")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(caption).toContainText("thrown away");
  await expect(page.locator("svg .thrown")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.locator("svg .cost")).toHaveCSS("opacity", "1");
  await next(page).click();

  // Mixed: six wrong guesses. Sorted: one.
  await expect(title(page)).toHaveText("Watch it guess");
  const wrong = page.getByTestId("wrong-guesses");
  for (let i = 0; i < 8; i++) await page.getByTestId("guess-next").click();
  await expect(wrong).toHaveText("Wrong guesses: 6");
  await page.getByTestId("guess-again").click();
  await expect(page.getByTestId("pixels").getByRole("listitem").first()).toContainText("0x05");
  for (let i = 0; i < 8; i++) await page.getByTestId("guess-next").click();
  await expect(wrong).toHaveText("Wrong guesses: 1");
  await next(page).click();

  await expect(title(page)).toHaveText("Brightest first");
  await page.getByTestId("choice-wrong").first().click();
  await expect(result).toContainText("wrong guesses");
  await page.getByTestId("choice-wrong").last().click();
  await expect(result).toContainText("how often the answer changes");
  await page.getByTestId("choice-right").click();
  await expect(result).toContainText("The direction doesn't matter");
  await next(page).click();

  await expect(title(page)).toHaveText("No if, no guess");
  await tapNext(page, 2);
  await expect(page.getByText("0xFFFFFFFFFFFFFFFF")).toBeVisible();
  await tapNext(page, 4);
  await expect(step).toContainText("mixed or sorted");
  await next(page).click();

  await expect(title(page)).toHaveText("Same loop, one more trap");
  await tapNext(page, 2);
  await expect(step).toContainText("conditional move");
  await tapNext(page, 2);
  await expect(step).toContainText("branch-misses");
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the next step");
  await page.getByTestId("choice-wrong").first().click();
  await expect(result).toContainText("Slower");
  await page.getByTestId("choice-wrong").last().click();
  await expect(result).toContainText("No change");
  await page.getByTestId("choice-right").click();
  await expect(result).toContainText("a problem it doesn't have");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("branch prediction");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
