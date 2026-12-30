import { expect, type Page } from "@playwright/test";
import { takeLessonShots } from "./lesson-shots";

export async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  await takeLessonShots(page);
}

/**
 * Answer the quiz question on screen. Questions and choices are shuffled per attempt, so the runner
 * exposes the original indices (data-question / data-choice); `pick` maps original question → choice.
 */
export async function answerCurrent(page: Page, pick: (question: number) => number, confidence = 2) {
  const qi = Number(await page.getByTestId("quiz-question").getAttribute("data-question"));
  await page.locator(`[data-choice="${pick(qi)}"]`).click();
  await page.getByTestId(`confidence-${confidence}`).click();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByTestId("quiz-explanation")).toBeVisible();
  return qi;
}

/**
 * Replace the CodeMirror document the way a user does: focus, select all, insert. Playwright's `fill()` sets
 * a DOM selection that CodeMirror may move back to its own cursor before the text arrives, which leaves the
 * old document after the new one.
 */
export async function replaceEditorCode(page: Page, code: string) {
  const editor = page.getByTestId("code-editor-cm");
  await expect(editor).toHaveAttribute("data-ready", "1");
  await editor.locator(".cm-content").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(code);
}
