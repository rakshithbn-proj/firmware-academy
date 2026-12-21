import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.beforeEach(async ({ page }) => login(page));

test("decode a HardFault dump without AI, with lesson links (PW-20)", async ({ page }) => {
  await page.goto("/more");
  await page.getByRole("link", { name: /Debugging assistant/ }).click();
  await expect(page).toHaveURL(/\/debug$/);

  await page.getByTestId("sample-hardfault").click();
  await page.getByTestId("decode").click();
  await expect(page.getByTestId("decoded-kind")).toHaveText("Cortex-M fault dump");
  await expect(page.getByTestId("decoded")).toContainText("CFSR.PRECISERR");
  await expect(page.getByTestId("decoded")).toContainText("BFAR (valid)");
  await expect(page.getByTestId("decoded")).toContainText("thread mode, PSP stack");
  await expect(page.getByTestId("ai-analysis")).toHaveCount(0);
  // The pasted text stays in the box after submitting.
  await expect(page.getByTestId("dump-input")).toHaveValue(/CFSR {2}= 0x00008200/);

  const link = page.getByTestId("finding-lesson").filter({ hasText: "Step 2" }).first();
  await expect(link).toHaveAttribute("href", "/lessons/hardfault-analysis#step-2-where-the-stacked-frame");
  await link.click();
  await expect(page).toHaveURL(/\/lessons\/hardfault-analysis#step-2-where-the-stacked-frame$/);
});

test("decode a kernel oops and ask the AI (mock): only real lessons are linked (PW-20)", async ({ page }) => {
  await page.goto("/debug");
  await page.getByTestId("sample-oops").click();
  await page.getByTestId("decode-ai").click();
  await expect(page.getByTestId("decoded-kind")).toHaveText("Linux kernel report");
  await expect(page.getByTestId("trace").locator("li")).toHaveCount(6);
  await expect(page.getByTestId("decoded")).toContainText("offset 72");

  const ai = page.getByTestId("ai-analysis");
  await expect(ai).toContainText("AI mock mode");
  await expect(ai).toContainText("AI-written");
  await expect(page.getByTestId("ai-cause")).toHaveCount(2);
  // The mock also returns a non-existent slug; it must be dropped.
  await expect(page.getByTestId("ai-lesson")).toHaveCount(1);
  await expect(page.getByTestId("ai-lesson")).not.toHaveAttribute("href", /not-a-real-lesson/);
});

test("rejects an empty paste (PW-20)", async ({ page }) => {
  await page.goto("/debug");
  await page.getByTestId("dump-input").fill("short");
  await page.getByTestId("decode").click();
  await expect(page.getByRole("alert").filter({ hasText: "at least a line or two" })).toBeVisible();
});
