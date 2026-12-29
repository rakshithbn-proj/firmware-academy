import { expect, test } from "@playwright/test";
import { login } from "./helpers";

// Serial: the second test uses the plan the first one starts.
test.describe.configure({ mode: "serial" });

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

test("the daily plan fits the time budget on /plan and the dashboard (PW-14)", async ({ page }) => {
  await page.goto("/plan");
  const today = page.getByTestId("today");
  await expect(today).toBeVisible();
  await expect(page.getByTestId("today-minutes")).toContainText("of 45 min");
  // Every week-1 item takes 20-30 min and cards take at most 15, so the first undone item fits.
  await expect(today.getByTestId("today-item").first()).toBeVisible();
  // A lesson with a script opens in the player (ADR-060).
  await expect(today.getByRole("link", { name: /Integer Promotion/ })).toHaveAttribute("href", "/lessons/integer-types-and-promotion/play");
  await expect(page.getByTestId("budget-45")).toHaveAttribute("aria-pressed", "true");

  // 15 minutes: no week-1 item fits, and the card says what is next instead of overrunning.
  await page.getByTestId("budget-15").click();
  await expect(page.getByTestId("budget-15")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("today-minutes")).toContainText("of 15 min");
  await expect(today.getByTestId("today-item")).toHaveCount(0);
  await expect(today).toContainText(/Nothing fits 15 minutes today|Doesn.t fit today/);

  await page.getByTestId("budget-60").click();
  await expect(page.getByTestId("today-minutes")).toContainText("of 60 min");

  await page.goto("/");
  await expect(page.getByTestId("today")).toBeVisible();
  await expect(page.getByTestId("today-minutes")).toContainText("of 60 min");
  await expect(page.getByTestId("today-start-plan")).toHaveCount(0);
  await page.getByTestId("today-plan-link").click();
  await expect(page).toHaveURL(/\/plan$/);
});

test("the study profile in Settings changes the plan's role and daily time (PW-37)", async ({ page }) => {
  await page.goto("/settings");
  const profile = page.getByTestId("study-profile");
  await expect(page.getByTestId("study-profile-summary")).toContainText(
    "GPU firmware / kernel driver engineer, 60 min a day (about 7 h a week)",
  );
  await page.getByTestId("profile-role").selectOption("safety-critical");
  await page.getByTestId("profile-minutes").selectOption("90");
  await profile.getByTestId("profile-save").click();
  await expect(page.getByTestId("study-profile-summary")).toContainText(
    "Safety-critical / real-time embedded engineer, 90 min a day (about 10.5 h a week)",
  );

  await page.goto("/plan");
  await expect(page.getByTestId("plan-status")).toContainText("Day 1 of 91");
  await expect(page.getByTestId("budget-90")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Safety-critical / real-time embedded engineer").first()).toBeVisible();
});

test("the study profile can be reset from Settings, after a confirmation", async ({ page }) => {
  await page.goto("/settings");
  const summary = page.getByTestId("study-profile-summary");
  await expect(summary).toContainText("90 min a day");

  // Cancelling changes nothing.
  page.once("dialog", (d) => d.dismiss());
  await page.getByTestId("profile-reset").click();
  await page.reload();
  await expect(summary).toContainText("90 min a day");

  page.once("dialog", (d) => d.accept());
  await page.getByTestId("profile-reset").click();
  await expect(summary).toContainText("No plan yet");
  await expect(page.getByTestId("profile-reset")).toHaveCount(0);
  await expect(page.getByTestId("profile-minutes")).toHaveValue("45");

  await page.goto("/plan");
  await expect(page.getByTestId("start-plan-gpu-firmware")).toBeVisible();

  // A new profile starts again at day 1.
  await page.goto("/settings");
  await page.getByTestId("profile-save").click();
  await expect(page.getByTestId("profile-reset")).toBeVisible();
  await page.goto("/plan");
  await expect(page.getByTestId("plan-status")).toContainText("Day 1 of 91");
});
