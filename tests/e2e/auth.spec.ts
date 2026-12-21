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

test("a signed-out cookie stays dead, and other devices can be signed out (PW-16)", async ({ browser, page }) => {
  // Device A signs in; keep a copy of its cookie as if it had been stolen.
  await login(page);
  const stolen = await page.context().cookies();
  await page.goto("/settings");
  await page.getByTestId("logout").click();
  await expect(page).toHaveURL(/\/login/);

  const thief = await browser.newContext();
  await thief.addCookies(stolen);
  const tp = await thief.newPage();
  await tp.goto("/tracks");
  await expect(tp).toHaveURL(/\/login/); // revoked server-side, not just deleted in the browser
  // The login page stays usable with a revoked-but-signed cookie (no redirect loop).
  await expect(tp.getByLabel("Password")).toBeVisible();

  // Device B signs in; device A signs in again and signs out every other device.
  await login(tp);
  await login(page);
  await page.goto("/settings");
  await expect(page.getByTestId("sessions")).toContainText("this device");
  await page.getByTestId("logout-others").click();
  await expect(page.getByTestId("logout-others-result")).toContainText(/Signed out [1-9]\d* other/);
  await tp.goto("/tracks");
  await expect(tp).toHaveURL(/\/login/);
  await page.goto("/tracks");
  await expect(page).toHaveURL("/tracks");
  await thief.close();
});
