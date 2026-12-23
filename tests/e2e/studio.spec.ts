import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.beforeEach(async ({ page }) => login(page));

test("a timed design session autosaves, submits, and is self-assessed and reviewed", async ({ page }) => {
  await page.goto("/practice");
  await page.getByTestId("practice-studio").click();
  await expect(page.getByTestId("scenario")).toHaveCount(16);
  await page.getByTestId("start-fleet-ota-updates-15").click();

  await expect(page).toHaveURL(/\/studio\/\d+$/);
  await expect(page.getByTestId("timer")).toHaveText(/^1[45]:\d\d$/);
  await expect(page.getByTestId("answer-failure")).toBeVisible();
  await expect(page.getByTestId("answer-interfaces")).toHaveCount(0); // 15-minute plan has 3 sections

  await page.getByTestId("answer-requirements").fill("Signed images only, A/B slots, 60 GB per full rollout so use deltas.");
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await page.reload();
  await expect(page.getByTestId("answer-requirements")).toHaveValue(/Signed images only/);

  await page
    .getByTestId("answer-architecture")
    .fill("Immutable bootloader verifies the app; staging slot in QSPI; resumable chunked download.");
  // The diagram is drawn while typing, saved with the answers and shown again in the review.
  await page.getByTestId("diagram-text").fill("Cloud -> Phone app -> Device: BLE\ngroup Trusted: Cloud\nDevice ->");
  await expect(page.getByTestId("diagram-errors")).toContainText("Line 3");
  await page.getByTestId("diagram-text").fill("Cloud -> Phone app -> Device: BLE\ngroup Trusted: Cloud");
  await expect(page.getByTestId("diagram-errors")).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Architecture diagram: 3 boxes, 2 links." })).toBeVisible();
  await expect(page.getByTestId("save-state")).toHaveText("Saved");
  await page.reload();
  await expect(page.getByTestId("diagram-text")).toHaveValue(/Phone app/);
  const axe = await new AxeBuilder({ page }).include("main").analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await page.getByTestId("submit-design").click();

  await expect(page.getByTestId("review-requirements")).toContainText("Signed images only");
  await expect(page.getByTestId("review-requirements")).toContainText("A strong answer covers");
  await expect(page.getByTestId("review-architecture").getByRole("img")).toContainText("Phone app");
  await expect(page.getByTestId("review-failure")).toContainText("Left blank.");

  // Rate every item "Partly" → 50 %.
  const groups = page.getByTestId("self-assessment").getByRole("radiogroup");
  const n = await groups.count();
  for (let i = 0; i < n; i++) await groups.nth(i).getByText("Partly").click();
  await page.getByTestId("save-self-assessment").click();
  await expect(page.getByRole("status").filter({ hasText: "Self-assessment saved." })).toBeVisible();
  await expect(page.getByTestId("self-score")).toHaveText("50%");

  await page.getByTestId("request-review").click();
  await expect(page.getByTestId("ai-review")).toContainText("Mock review generated without calling the AI");

  await page.goto("/studio");
  await expect(page.getByTestId("studio-history")).toContainText("Secure OTA updates for a 100k-device IoT fleet");
  await expect(page.getByTestId("studio-history")).toContainText("50%");
});
