import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 3, lesson 3 in the interactive player: "Two counters, one line".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the false sharing lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/cache-aware-programming/play");
  await expect(title(page)).toHaveText("Two counters, one line");
  await page.getByRole("button", { name: "Start" }).click();

  const caption = page.getByTestId("film-caption");
  const choice = page.getByTestId("choice-result");

  await expect(title(page)).toHaveText("The line that couldn't stay");
  await tapNext(page, 3);
  await expect(page.locator("svg .n5")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(caption).toContainText("false sharing");
  await next(page).click();

  // In one line it moves on every add but the first. Apart, never.
  await expect(title(page)).toHaveText("Move the counter");
  const addInTurn = async () => {
    for (let i = 0; i < 3; i++) for (const core of [0, 1]) await page.getByTestId(`add-${core}`).click();
  };
  await addInTurn();
  await expect(page.getByTestId("moves")).toHaveText("Lines moved: 5");
  await page.getByTestId("move-b").click();
  await addInTurn();
  await expect(page.getByTestId("moves")).toHaveText("Lines moved: 0");
  await expect(page.getByTestId("place-result")).toContainText("No waiting.");
  await next(page).click();

  await expect(title(page)).toHaveText("Pick an address for b");
  await page.getByTestId("choice-wrong").first().click();
  await expect(choice).toContainText("0x103F");
  await page.getByTestId("choice-wrong").last().click();
  await expect(choice).toContainText("still in the same line");
  await page.getByTestId("choice-right").click();
  await expect(choice).toContainText("Its own line");
  await next(page).click();

  await expect(title(page)).toHaveText("Ask for a line each");
  await tapNext(page, 1);
  await expect(page.getByText("0x00001040")).toBeVisible();
  await tapNext(page, 2);
  await expect(page.getByTestId("step")).toContainText("0.24 s");
  await next(page).click();

  await expect(title(page)).toHaveText("Same counters, one more trap");
  await tapNext(page, 2);
  await expect(page.locator("svg .dropped")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.locator("svg .fetch")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("A place for stop");
  await page.getByTestId("choice-wrong").first().click();
  await expect(choice).toContainText("changed sides");
  await page.getByTestId("choice-wrong").last().click();
  await expect(choice).toContainText("neighbour");
  await page.getByTestId("choice-right").click();
  await expect(choice).toContainText("Both keep a copy");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("false sharing");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
