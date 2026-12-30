import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 2, lesson 2 in the interactive player: "Four slots, no lock".
const PLAY = "/lessons/lock-free-programming/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the lock-free lesson from context to the lesson check", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("Four slots, no lock");
  await expect(page.getByRole("main")).toContainText("four slots, used in turn");
  await page.getByRole("button", { name: "Start" }).click();

  // Fill the ring, get refused, free a slot, and see it used again.
  await expect(title(page)).toHaveText("Run the ring");
  const add = page.getByTestId("ring-add");
  const take = page.getByTestId("ring-take");
  const result = page.getByTestId("ring-result");
  const slot = (n: number) => page.getByTestId("slots").getByRole("listitem").nth(n);
  await take.click();
  await expect(result).toContainText("Nothing to take.");
  for (let i = 0; i < 4; i++) await add.click();
  await expect(slot(3)).toContainText("0xA4");
  await expect(slot(3)).toContainText("waiting");
  await add.click();
  await expect(result).toContainText("Refused.");
  await take.click();
  await expect(result).toContainText("The worker ran 0xA1 from slot 0");
  await expect(slot(0)).toContainText("0xA1");
  await expect(slot(0)).toContainText("free");
  await add.click();
  await expect(slot(0)).toContainText("0xA5");
  await expect(page.getByTestId("counters")).toContainText("0x5 & 3 = slot 1");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(result).toHaveText("The ring is empty. Add a job.");
  await next(page).click();

  await expect(title(page)).toHaveText("The slot given back too early");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  await tapNext(page, 2);
  await expect(page.getByTestId("film-caption")).toContainText("over 0xA1");
  await expect(page.locator("svg .new")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);
  await expect(page.getByTestId("film-caption")).toContainText("second time");
  await expect(page.locator("svg .twice")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Run it, then free it");
  await expect(page.getByTestId("thread")).toContainText("head & 3");
  await expect(page.getByTestId("step")).toContainText("No job is finished yet");
  await tapNext(page, 2);
  await expect(page.getByTestId("step")).toContainText("The handler refuses 0xA5");
  await tapNext(page, 2);
  await expect(page.getByTestId("step")).toContainText("Release forbids that");
  await expect(page.getByText("So tail moves last.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the fix");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Rarer, not fixed");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Hangs");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Every job is safe");
  await next(page).click();

  // The urgent handler lands after our look, and ours writes over its job.
  const caption = page.getByTestId("film-caption");
  await expect(title(page)).toHaveText("Same ring, one more trap");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  await tapNext(page, 3);
  await expect(caption).toContainText("over 0xA7");
  await expect(page.locator("svg .a6at1")).toHaveCSS("opacity", "1");
  await expect(page.locator("svg .a7")).toHaveCSS("opacity", "0");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("One step later");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("It doesn't know that");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("It can't wait");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("0xA6 is lost");
  await next(page).click();

  await expect(title(page)).toHaveText("Claim it first");
  await tapNext(page, 2);
  await expect(caption).toContainText("the claim fails");
  await expect(page.locator("svg .fails")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);
  await expect(caption).toContainText("Both jobs are kept");
  await expect(page.locator("svg .a6at2")).toHaveCSS("opacity", "1");
  await expect(page.locator("svg .a7")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the order");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("where we started");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("our claim fails");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Both jobs are kept");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await expect(page.getByRole("main")).toContainText("Design a queue (our ring) between an interrupt handler and a task (our worker)");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("check again that the ring isn't full");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
