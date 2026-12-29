import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Interactive lesson 2: "The check that arrived too late". The player itself is covered by play.spec.ts.
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });
const caption = (page: Page) => page.getByTestId("film-caption");
const step = (page: Page) => page.getByTestId("step");

test.beforeEach(async ({ page }) => login(page));

test("play lesson 2 from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/ub-aliasing-lifetime/play");
  await expect(title(page)).toHaveText("The check that arrived too late");
  await expect(page.getByRole("main")).toContainText("a pointer to nothing");
  await page.getByRole("button", { name: "Start" }).click();

  await expect(title(page)).toHaveText("It passed review");
  for (const text of ["It takes our job", "Our job joins the right queue", "approves", "with NULL", "crashes. Why?"]) {
    await expect(caption(page)).toContainText(text);
    await next(page).click();
  }

  await expect(title(page)).toHaveText("Where the check went");
  await expect(page.getByTestId("thread")).toContainText("ring 0x2");
  await expect(page.getByText("C promises nothing about the result")).toBeVisible();
  for (const text of ["isn't NULL", "deletes it", "keeps the check", "The check can't help"]) {
    await expect(step(page)).toContainText(text);
    await next(page).click();
  }
  await expect(step(page)).toContainText("CVE-2009-1897");
  await expect(page.getByText("the read still comes first.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the fix");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("The firmware build deletes this one too");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("before it reads anything");
  await next(page).click();

  await expect(title(page)).toHaveText("Another check that vanishes");
  for (const text of ["already there", "wraps round", "deletes the check"]) {
    await expect(step(page)).toContainText(text);
    await next(page).click();
  }
  await expect(step(page)).toContainText("-fno-strict-overflow");
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the check that stays");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Deleted");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Misses our job");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Works in both");
  await next(page).click();

  await expect(title(page)).toHaveText("Same job, one more trap");
  for (const text of ["stack", "interrupt handler", "gives up and returns", "its own data", "writes done there", "nothing wrong"]) {
    await expect(caption(page)).toContainText(text);
    await next(page).click();
  }

  await expect(title(page)).toHaveText("Stop the late write");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Rarer, not fixed");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("Still written late");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("finds no job and writes nothing");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("check before I read");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
