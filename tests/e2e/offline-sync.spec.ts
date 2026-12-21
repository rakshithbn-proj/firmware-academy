import { expect, test } from "@playwright/test";
import { shuffleChoices } from "../../src/lib/learning/quiz";
import { seedQuizzes } from "../../src/lib/db/seed/quizzes-content";
import { answerCurrent, login } from "./helpers";

// ADR-033: a quiz, a note and a completion made with no connection are queued on the device and
// replayed to /api/sync when the connection returns.

test.beforeEach(async ({ page }) => login(page));

test("a lesson check taken offline is scored on the device and synced on reconnect", async ({ page, context }) => {
  const correct = seedQuizzes["watchdogs"].map((q) => shuffleChoices(q).answerIndex);
  await page.goto("/lessons/watchdogs");
  await page.getByTestId("start-lesson-check").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();

  await context.setOffline(true);
  for (let i = 0; i < correct.length; i++) {
    await answerCurrent(page, (qi) => correct[qi]);
    await page.getByRole("button", { name: i === correct.length - 1 ? "See results" : "Next question" }).click();
  }
  await expect(page.getByTestId("quiz-result")).toContainText(`${correct.length}/${correct.length}`);
  await expect(page.getByTestId("quiz-saved-offline")).toBeVisible();
  await expect(page.getByTestId("outbox-status")).toContainText("1 change saved offline");

  const synced = page.waitForResponse((r) => r.url().endsWith("/api/sync") && r.status() === 200);
  await context.setOffline(false);
  const body = (await (await synced).json()) as { results: { status: string }[] };
  expect(body.results.map((r) => r.status)).toEqual(["applied"]);
  await expect(page.getByTestId("outbox-status")).toHaveCount(0);

  // The server now has the attempt: the lesson is completed.
  await page.goto("/lessons/watchdogs");
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
});

test("a note and a completion made offline survive a reload and sync later", async ({ page, context }) => {
  await page.goto("/lessons/timers-and-pwm");
  await expect(page.getByRole("heading", { name: "Calculating PSC and ARR" })).toBeVisible();
  // Start from "not done" even on a retry, which runs against the same database.
  const toggle = page.getByTestId("toggle-complete");
  if (/Mark as not done/.test(await toggle.innerText())) {
    await toggle.click();
    await expect(toggle).toHaveText(/Mark complete/);
  }

  await context.setOffline(true);
  await page.getByTestId("toggle-complete").click();
  await expect(page.getByTestId("complete-saved-offline")).toBeVisible();
  await expect(page.getByTestId("toggle-complete")).toHaveText(/Mark as not done/);

  await page.locator("#note-input").fill("ARR = f_timer / (PSC + 1) / f_pwm - 1");
  await page.getByTestId("save-note").click();
  await expect(page.getByTestId("note-offline")).toBeVisible();
  await expect(page.getByTestId("outbox-status")).toContainText("2 changes saved offline");

  // Still offline: the queue is in localStorage, so a reload from the service worker's cache keeps it.
  await page.reload();
  await expect(page.getByTestId("outbox-status")).toContainText("2 changes saved offline");

  const synced = page.waitForResponse((r) => r.url().endsWith("/api/sync") && r.status() === 200);
  await context.setOffline(false);
  const body = (await (await synced).json()) as { results: { status: string }[] };
  // Applied once; a replay of the same ids would read "duplicate" (exactly-once is covered by the
  // integration test). Nothing may be rejected, and the queue must drain.
  expect(body.results).toHaveLength(2);
  expect(body.results.every((r) => r.status === "applied" || r.status === "duplicate")).toBe(true);
  await expect(page.getByTestId("outbox-status")).toHaveCount(0);

  await page.goto("/lessons/timers-and-pwm");
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();
  await expect(page.getByTestId("note").filter({ hasText: "ARR = f_timer" }).first()).toBeVisible();
  await expect(page.getByTestId("outbox-status")).toHaveCount(0);
});
