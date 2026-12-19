import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("unauthenticated visitors are redirected to login, preserving the target", async ({ page }) => {
  await page.goto("/tracks");
  await expect(page).toHaveURL(/\/login\?next=%2Ftracks/);
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/tracks");
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Password").fill("definitely-wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Incorrect password." })).toBeVisible();
});

test("API routes reject unauthenticated requests", async ({ request }) => {
  const res = await request.post("/api/chat", { data: { message: "hi" } });
  expect(res.status()).toBe(401);
  expect((await request.get("/api/health")).status()).toBe(200);
});

test("sign out ends the session", async ({ page }) => {
  await login(page);
  await page.goto("/settings");
  await expect(page.getByTestId("mock-banner")).toBeVisible();
  await page.getByTestId("logout").click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);
});
