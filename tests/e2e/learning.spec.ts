import { expect, test } from "@playwright/test";
import { plannedLessonSlugs } from "../support/planned";
import { login } from "./helpers";

// The first planned lesson: generated here in mock mode (ai-off.spec.ts uses the second).
const [generatedSlug] = plannedLessonSlugs();

test.beforeEach(async ({ page }) => login(page));

test("browse a track, read a lesson and complete it", async ({ page }) => {
  await page.getByRole("link", { name: "Learn" }).click();
  await page.getByRole("link", { name: /ARM and SoC Architecture/ }).click();
  await page.getByRole("link", { name: /UART: Asynchronous Serial/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "UART: Asynchronous Serial" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The frame" })).toBeVisible();

  await page.getByTestId("toggle-complete").click();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await expect(page.getByTestId("toggle-complete")).toHaveText(/Mark as not done/);

  await page.goto("/");
  await expect(page.getByTestId("streak")).toHaveText("1");
});

test("generate a missing lesson, take the quiz", async ({ page }) => {
  await page.goto(`/lessons/${generatedSlug}`);
  await page.getByTestId("generate-lesson").click();
  await expect(page.getByText("AI-written")).toBeVisible();
  await expect(page.getByText("Mock lesson generated")).toBeVisible();

  await page.getByTestId("generate-quiz").click();
  await expect(page).toHaveURL(new RegExp(`/lessons/${generatedSlug}/quiz\\?q=\\d+$`));
  await expect(page.getByRole("heading", { level: 1, name: "AI quiz" })).toBeVisible();
  for (let i = 0; i < 5; i++) {
    await page.getByRole("radio").nth(1).click();
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    const next = page.getByRole("button", { name: i < 4 ? "Next question" : "See results" });
    await next.click();
  }
  await expect(page.getByTestId("quiz-result")).toContainText("/5");
});

test("make flashcards from a lesson and review them", async ({ page }) => {
  await page.goto("/lessons/volatile-and-mmio");
  await page.getByTestId("generate-cards").click();
  await expect(page.getByText(/Added \d+ cards/)).toBeVisible();

  await page.getByRole("link", { name: "Practice" }).click();
  await page.getByTestId("practice-review").click();
  await expect(page.getByTestId("flashcard")).toBeVisible();
  const remaining = page.getByTestId("review-remaining");
  await expect(remaining).toContainText("remaining");
  const before = await remaining.textContent();
  await page.getByTestId("flashcard").click();
  await expect(page.getByTestId("flashcard-back")).toBeVisible();
  await page.getByTestId("grade-good").click();
  await expect(remaining).not.toHaveText(before!);
});

test("ask the tutor about a lesson (streamed, persisted)", async ({ page }) => {
  await page.goto("/lessons/nvic-and-isrs");
  await page.getByTestId("ask-tutor").click();
  await expect(page).toHaveURL(/\/tutor\/new\?lesson=nvic-and-isrs/);
  await page.getByLabel("Message the tutor").fill("Why keep ISRs short?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/tutor\/\d+$/);
  await expect(page.getByTestId("assistant-message").last()).toContainText("AI mock mode");

  // Persisted: reload shows both messages
  await page.reload();
  await expect(page.getByText("Why keep ISRs short?").first()).toBeVisible();
  await page.goto("/tutor");
  await expect(page.getByRole("link", { name: /Why keep ISRs short\?/ })).toBeVisible();
});
