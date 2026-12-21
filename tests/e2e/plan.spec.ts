import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.beforeEach(async ({ page }) => login(page));

test("start the 90-day plan for a role and see week 1 with its diagnostic", async ({ page }) => {
  await page.goto("/practice");
  await page.getByTestId("practice-plan").click();
  await expect(page).toHaveURL(/\/plan$/);
  await page.getByTestId("start-plan-gpu-firmware").click();

  await expect(page.getByTestId("plan-status")).toContainText("Day 1 of 91");
  await expect(page.getByTestId("plan-week")).toHaveText("Week 1: Diagnostic, and C under scrutiny");
  await expect(page.getByTestId("diagnostic").getByRole("listitem")).toHaveCount(6);
  await expect(page.getByTestId("plan-weeks").locator("details")).toHaveCount(13);
  await expect(page.getByTestId("week-1")).toHaveAttribute("open", "");
  await expect(page.getByTestId("week-5")).toContainText("Depth");
  await expect(page.getByTestId("routine")).toContainText("Review due flashcards");
});
