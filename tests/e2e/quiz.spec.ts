import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { shuffleChoices } from "../../src/lib/learning/quiz";
import { seedQuizzes } from "../../src/lib/db/seed/quizzes-content";
import { answerCurrent, login } from "./helpers";

// The seed shuffles choices deterministically, so the stored correct index is reproducible here.
const answersFor = (slug: string) => seedQuizzes[slug].map((q) => shuffleChoices(q).answerIndex);

async function answer(page: Page, pick: (qi: number) => number, last: boolean) {
  await answerCurrent(page, pick);
  await page.getByRole("button", { name: last ? "See results" : "Next question" }).click();
}

test.beforeEach(async ({ page }) => login(page));

test("passing the hand-written lesson check completes the lesson without any AI call", async ({ page }) => {
  const correct = answersFor("integer-types-and-promotion");
  await page.goto("/lessons/integer-types-and-promotion");
  await expect(page.getByRole("heading", { name: "Integer promotion", exact: true })).toBeVisible();
  await page.getByTestId("start-lesson-check").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();

  for (let i = 0; i < correct.length; i++) {
    if (i === 0) {
      await answerCurrent(page, (qi) => correct[qi]);
      await expect(page.getByTestId("quiz-explanation")).toContainText("Correct");
      await page.getByRole("button", { name: "Next question" }).click();
    } else {
      await answer(page, (qi) => correct[qi], i === correct.length - 1);
    }
  }

  const result = page.getByTestId("quiz-result");
  await expect(result).toContainText(`${correct.length}/${correct.length}`);
  await expect(page.getByTestId("lesson-completed-by-quiz")).toBeVisible();
  await expect(page.getByTestId("answer-review").getByRole("listitem")).toHaveCount(correct.length);
  await expect(page.getByTestId("add-missed")).toHaveCount(0);

  // Progress persisted server-side: lesson page, track list and next-lesson flow reflect it.
  await page.getByTestId("next-lesson").click();
  await expect(page).toHaveURL("/lessons/pointers-and-memory-layout");
  await page.goto("/lessons/integer-types-and-promotion");
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await expect(page.getByTestId("start-lesson-check-best")).toHaveText(`✓ ${correct.length}/${correct.length}`);
  await page.goto("/tracks/embedded-c");
  await expect(page.getByTestId("lesson-best").first()).toHaveText("Quiz best 100%");
});

test("an unfinished quiz resumes after a reload", async ({ page }) => {
  const correct = answersFor("pointers-and-memory-layout");
  await page.goto("/lessons/pointers-and-memory-layout");
  await page.getByTestId("start-lesson-check").click();
  await answer(page, (qi) => correct[qi], false);
  const second = Number(await page.getByTestId("quiz-question").getAttribute("data-question"));
  await page.locator(`[data-choice="${correct[second]}"]`).click();
  await page.getByTestId("confidence-1").click();

  // The shuffled order, the chosen answer and the confidence all survive a reload.
  await page.reload();
  await expect(page.getByTestId("quiz-position")).toHaveText(`Question 2 of ${correct.length}`);
  await expect(page.getByTestId("quiz-question")).toHaveAttribute("data-question", String(second));
  await expect(page.locator(`[data-choice="${correct[second]}"] input`)).toBeChecked();
  await expect(page.getByTestId("confidence-1")).toHaveAttribute("aria-pressed", "true");
});

test("each attempt shuffles question order and choices, and checking needs a confidence rating", async ({ page }) => {
  const orders = new Set<string>();
  for (let k = 0; k < 4; k++) {
    await page.goto("/lessons/volatile-and-mmio/quiz");
    const q = page.getByTestId("quiz-question");
    await expect(q).toBeVisible();
    const choices = await page.locator("[data-choice]").evaluateAll((els) => els.map((e) => e.getAttribute("data-choice")).join(""));
    orders.add(`${await q.getAttribute("data-question")}:${choices}`);
  }
  expect(orders.size).toBeGreaterThan(1);

  await page.locator("[data-choice]").first().click();
  await expect(page.getByRole("button", { name: "Check answer" })).toBeDisabled();
  await page.getByTestId("confidence-0").click();
  await expect(page.getByRole("button", { name: "Check answer" })).toBeEnabled();
});

test("a failed quiz explains each answer and can send missed questions to review", async ({ page }) => {
  const correct = answersFor("nvic-and-isrs");
  await page.goto("/lessons/nvic-and-isrs");
  await page.getByTestId("start-lesson-check").click();
  for (let i = 0; i < correct.length; i++) {
    await answerCurrent(page, (qi) => (correct[qi] + 1) % 4);
    await expect(page.getByTestId("quiz-explanation")).toContainText("Not quite");
    await expect(page.getByTestId("quiz-explanation")).toContainText("You were sure");
    await page.getByRole("button", { name: i === correct.length - 1 ? "See results" : "Next question" }).click();
  }
  await expect(page.getByTestId("quiz-result")).toContainText(`0/${correct.length}`);
  await expect(page.getByTestId("quiz-result")).toContainText("You need 80% to pass");
  await expect(page.getByTestId("lesson-completed-by-quiz")).toHaveCount(0);

  await page.getByTestId("add-missed").click();
  await expect(page.getByText(`Added ${correct.length} cards to your review deck.`)).toBeVisible();

  await page.goto("/review");
  await expect(page.getByTestId("flashcard")).toBeVisible();
  await page.goto("/lessons/nvic-and-isrs");
  await expect(page.getByText("Completed", { exact: true })).toHaveCount(0);
  await expect(page.getByTestId("start-lesson-check-best")).toHaveText(`0/${correct.length}`);

  // The misses surface as a weak topic with its reasons.
  await page.goto("/practice");
  await expect(page.getByTestId("weak-topics")).toContainText("The NVIC and Interrupt Service Routines");
  await expect(page.getByTestId("weak-topics")).toContainText("best quiz score 0%");
});

test("quiz answers work with the arrow keys and pass axe", async ({ page }) => {
  await page.goto("/lessons/volatile-and-mmio/quiz");
  const radios = page.getByRole("radio");
  await radios.first().focus();
  await page.keyboard.press("Space");
  await expect(radios.first()).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(radios.nth(1)).toBeChecked();
  await expect(radios.nth(1)).toBeFocused();
  const axe = await new AxeBuilder({ page }).include("main").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});
