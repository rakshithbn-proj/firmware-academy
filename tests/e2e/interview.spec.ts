import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { getDrill } from "../../src/lib/learning/drill-bank";
import { login, replaceEditorCode } from "./helpers";

test.beforeEach(async ({ page }) => login(page));

test("a timed drill hides follow-ups until the answer is in, asks for confidence, and scores honestly", async ({ page }) => {
  await page.goto("/practice");
  await page.getByTestId("practice-interview").click();
  await expect(page).toHaveURL(/\/interview$/);
  await expect(page.getByTestId("readiness-score")).toHaveText("0");
  await expect(page.getByTestId("readiness-verdict")).toHaveText("Not yet");

  await page.getByTestId("category-rt-scheduling").locator("summary").click();
  await page.getByTestId("start-rm-response-time-timed").click();
  await expect(page).toHaveURL(/\/interview\/attempt\/\d+$/);
  await expect(page.getByTestId("drill-timer")).toHaveText(/^1[56]:\d\d$/); // 10 min + 2 follow-ups × 3 min
  await expect(page.getByTestId("drill-prompt")).toContainText("rate-monotonic");
  await expect(page.getByText("Follow-up 1")).toHaveCount(0);

  await page.getByTestId("drill-answer").fill("U = 0.833 exceeds 0.780, so RTA: R1 = 1, R2 = 3, R3 = 10. Schedulable.");
  await page.reload(); // the draft survives a reload
  await expect(page.getByTestId("drill-answer")).toHaveValue(/R3 = 10/);
  await page.getByTestId("submit-answer").click();

  await expect(page.getByTestId("follow-up-answer-0")).toBeVisible();
  await page.getByTestId("follow-up-answer-0").fill("EDF schedules it: U ≤ 1.");
  await page.getByTestId("follow-up-answer-1").fill("Add jitter to the interference term.");
  await expect(page.getByTestId("submit-follow-ups")).toBeDisabled();
  await page.getByTestId("drill-confidence-2").click();
  await page.getByTestId("submit-follow-ups").click();

  await expect(page.getByTestId("model-answer")).toContainText("R3 = 10");
  await expect(page.getByTestId("your-answer")).toContainText("R3 = 10");
  await expect(page.getByTestId("drill-score")).toHaveText("Rate below");

  const groups = page.getByTestId("drill-self-score").getByRole("radiogroup");
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByText("Covered").click();
  await page.getByTestId("save-drill-scores").click();
  await expect(page.getByTestId("drill-score")).toHaveText("100%");

  await page.goto("/interview");
  await expect(page.getByTestId("drill-history")).toContainText("100%");
  // One strong drill in one area is not readiness: breadth, level caps and role weights keep it low.
  const rt = Number(await page.getByTestId("category-score-rt-scheduling").textContent());
  expect(rt).toBeGreaterThan(0);
  expect(rt).toBeLessThanOrEqual(70);
  await page.getByTestId("role-safety-critical").click();
  await expect(page).toHaveURL(/role=safety-critical/);
  expect(Number(await page.getByTestId("readiness-score").textContent())).toBeLessThan(40);
});

test("study mode shows the reference straight away and is not scored", async ({ page }) => {
  await page.goto("/interview");
  await page.getByTestId("category-gpu").locator("summary").click();
  await page.getByTestId("start-gpu-coalescing-study").click();
  await expect(page.getByTestId("study-note")).toBeVisible();
  await expect(page.getByTestId("model-answer")).toContainText("12.5 %");
  await expect(page.getByTestId("drill-self-score")).toHaveCount(0);
});

test("a mock loop picks four timed rounds ending with behavioural", async ({ page }) => {
  await page.goto("/interview?role=linux-bsp");
  await page.getByTestId("start-loop").click();
  await expect(page).toHaveURL(/\/interview\/loop\/\d+$/);
  await expect(page.getByTestId("loop-rounds").getByRole("listitem")).toHaveCount(4);
  await expect(page.getByTestId("round-3")).toContainText("Behavioural");
  await expect(page.getByTestId("loop-result")).toContainText("appears when every round");
  await page.getByTestId("start-round-0").click();
  await expect(page).toHaveURL(/\/interview\/attempt\/\d+$/);
  await expect(page.getByText("Timed", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Mock loop" })).toBeVisible();
});

test("a lesson links the drills that practise it, and one starts from the lesson (PW-11)", async ({ page }) => {
  await page.goto("/lessons/uds-diagnostics");
  const card = page.getByTestId("lesson-drill-uds-flash-nrc");
  await expect(card).toContainText("Why does reprogramming fail? (UDS trace)");
  await card.getByRole("button", { name: "Study" }).click();
  await expect(page).toHaveURL(/\/interview\/attempt\/\d+$/);
  await expect(page.getByTestId("study-note")).toBeVisible();
  await expect(page.getByTestId("model-answer")).toContainText("maxNumberOfBlockLength");
});

test("AI feedback on a drill is a suggestion the learner can apply, never the score itself (PW-21)", async ({ page }) => {
  await page.goto("/lessons/uds-diagnostics");
  await page.getByTestId("lesson-drill-uds-flash-nrc").getByRole("button", { name: "Timed" }).click();
  await expect(page).toHaveURL(/\/interview\/attempt\/\d+$/);
  await page.getByTestId("drill-answer").fill("NRC 0x31 on RequestDownload: the block length exceeds maxNumberOfBlockLength.");
  await page.getByTestId("submit-answer").click();
  await page.getByTestId("follow-up-answer-0").fill("Check the security access level first.");
  await page.getByTestId("drill-confidence-1").click();
  await page.getByTestId("submit-follow-ups").click();

  await page.getByTestId("request-drill-feedback").click();
  await expect(page.getByTestId("drill-feedback-summary")).toContainText("AI mock mode");
  await expect(page.getByTestId("drill-ai-feedback")).toContainText("AI-written suggestions");
  await expect(page.getByTestId("drill-score")).toHaveText("Rate below");
  await expect(page.getByTestId("ai-suggested").first()).toContainText("AI suggests: Covered");

  await page.getByTestId("apply-ai-scores").click();
  await expect(page.getByTestId("drill-score")).toHaveText("Rate below"); // nothing saved yet
  await page.getByTestId("save-drill-scores").click();
  await expect(page.getByTestId("drill-score")).not.toHaveText("Rate below");
});

test("a coding drill runs against hidden tests, and failing code can't pass (PW-30)", async ({ page }) => {
  const model = /```c\n([\s\S]*?)```/.exec(getDrill("register-field-macros")!.modelAnswer)![1];
  const start = async () => {
    await page.goto("/interview");
    await page.getByTestId("category-coding").locator("summary").click();
    await page.getByTestId("start-register-field-macros-timed").click();
    await expect(page).toHaveURL(/\/interview\/attempt\/\d+$/);
  };
  const finish = async () => {
    await page.getByTestId("submit-answer").click();
    await page.getByTestId("drill-confidence-1").click();
    await page.getByTestId("submit-follow-ups").click();
  };
  const rateAll = async () => {
    const groups = page.getByTestId("drill-self-score").getByRole("radiogroup");
    for (let i = 0; i < (await groups.count()); i++) await groups.nth(i).getByText("Covered").click();
    await page.getByTestId("save-drill-scores").click();
  };

  // Working code: try it, reload (the draft survives), submit.
  await start();
  await replaceEditorCode(page, model);
  await page.getByTestId("run-drill-tests").click();
  await expect(page.getByTestId("run-result")).toContainText("All tests passed — 6/6 checks");
  await page.reload();
  await expect(page.getByTestId("code-editor-cm")).toContainText("MODE_MASK");
  await page.getByTestId("drill-answer").fill("volatile, one read and one write, unsigned constants.");
  const axe = await new AxeBuilder({ page }).include("main").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await finish();
  await expect(page.getByTestId("your-code")).toContainText("mode_set");
  await expect(page.getByTestId("drill-tests")).toContainText("All tests passed");
  await rateAll();
  await expect(page.getByTestId("drill-score")).toHaveText("100%");

  // The unchanged starter, rated "Covered" throughout, still can't pass.
  await start();
  await finish();
  await expect(page.getByTestId("drill-tests")).toContainText("Some tests failed");
  await rateAll();
  await expect(page.getByTestId("drill-score")).toHaveText("65%");
  await expect(page.getByTestId("tests-cap")).toBeVisible();
  await page.goto("/interview");
  await expect(page.getByTestId("drill-history")).toContainText("tests failed");
});
