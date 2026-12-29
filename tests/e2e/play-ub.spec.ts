import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Interactive lesson 2: "The check that arrived too late". The player itself is covered by play.spec.ts.
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });
const caption = (page: Page) => page.getByTestId("film-caption");
const step = (page: Page) => page.getByTestId("step");

/** Keep or delete the check on screen in one of the two builds. */
const pick = (page: Page, build: "Firmware" | "Linux kernel", answer: "Keep" | "Delete") =>
  page.getByRole("group", { name: `${build} build` }).getByRole("button", { name: answer }).click();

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

  // Nothing is judged until both builds have an answer, and a wrong answer can be changed.
  await expect(title(page)).toHaveText("Be the compiler");
  const result = page.getByTestId("compiler-result");
  await pick(page, "Firmware", "Keep");
  await expect(result).toHaveCount(0);
  await pick(page, "Linux kernel", "Keep");
  await expect(result).toContainText("Wrong: deleted in the firmware.");
  await expect(result).toContainText("Right: kept in the kernel.");
  await pick(page, "Firmware", "Delete");
  await expect(result).toContainText("Right: deleted in the firmware.");
  await next(page).click();
  for (const [round, flag] of [
    ["Round 2 of 3", "-fno-strict-overflow"],
    ["Round 3 of 3", "-fno-strict-aliasing"],
  ]) {
    await expect(page.getByText(round)).toBeVisible();
    await expect(result).toHaveCount(0);
    await pick(page, "Firmware", "Delete");
    await pick(page, "Linux kernel", "Keep");
    await expect(result).toContainText(flag);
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

  await expect(title(page)).toHaveText("Same job, one more trap");
  for (const text of ["stack", "interrupt handler", "gives up and returns", "its own data", "writes done there", "nothing wrong"]) {
    await expect(caption(page)).toContainText(text);
    await next(page).click();
  }

  await expect(title(page)).toHaveText("Stop the late write");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("Rarer, not fixed");
  await page.getByTestId("choice-wrong").last().click();
  await expect(page.getByTestId("choice-result")).toContainText("New bug");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("finds no job and writes nothing");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("check before I read");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
