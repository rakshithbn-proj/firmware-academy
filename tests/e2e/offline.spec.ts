import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("download a track, read it offline, then remove it", async ({ page, context }) => {
  await login(page);
  await page.goto("/downloads");
  await page.evaluate(async () => navigator.serviceWorker.ready);
  // Reload so the page is controlled by the active service worker.
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  const arm = page.getByTestId("download-arm-soc");
  await arm.getByTestId("download-track").click();
  await expect(arm.getByTestId("download-status")).toContainText("Available offline");
  await expect(page.getByTestId("offline-library")).toContainText("The NVIC and Interrupt Service Routines");

  await context.setOffline(true);
  // A downloaded lesson that was never opened in this browser.
  await page.goto("/lessons/uart-basics");
  await expect(page.getByRole("heading", { name: "Error flags" })).toBeVisible();
  // A page that isn't downloaded falls back to the offline page, which lists downloads.
  await page.goto("/tracks/automotive");
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await expect(page.getByTestId("offline-library")).toContainText("UART");
  await context.setOffline(false);

  await page.goto("/downloads");
  await arm.getByTestId("remove-download").click();
  await expect(arm.getByTestId("download-status")).toHaveCount(0);
  expect(await page.evaluate(async () => !!(await (await caches.open("fa-downloads-v1")).match("/lessons/uart-basics")))).toBe(false);
});

test("signing out deletes downloaded pages", async ({ page }) => {
  await login(page);
  await page.goto("/tracks/embedded-c");
  await page.getByTestId("download-embedded-c").getByTestId("download-track").click();
  await expect(page.getByTestId("download-status")).toBeVisible();
  await page.goto("/settings");
  await page.getByTestId("logout").click();
  await expect(page).toHaveURL(/\/login/);
  const left = await page.evaluate(async () => ({
    keys: (await caches.keys()).filter((k) => k.startsWith("fa-downloads") || k.startsWith("fa-pages")),
    index: localStorage.getItem("fa-downloads"),
  }));
  expect(left).toEqual({ keys: [], index: null });
});
