import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("settings downloads the learner's data as one JSON file", async ({ page }) => {
  await login(page);
  const question = "Which question should the export contain?";
  await page.goto("/tutor/new");
  await page.getByLabel("Message the tutor").fill(question);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/tutor\/\d+$/);

  await page.goto("/settings");
  await expect(page.getByTestId("export-data")).toContainText("a copy to keep, not a backup");
  const link = page.getByTestId("export-link");
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(download.suggestedFilename()).toMatch(/^firmware-academy-\d{4}-\d{2}-\d{2}\.json$/);

  const doc = JSON.parse(await readFile(await download.path(), "utf8"));
  expect(doc).toMatchObject({ app: "firmware-academy", formatVersion: 1 });
  const messages = doc.chatThreads.flatMap((t: { messages: { content: string }[] }) => t.messages.map((m) => m.content));
  expect(messages).toContain(question);
  await expect(page).toHaveURL("/settings");
});

test("the export needs a session and is not stored by the browser", async ({ page, request }) => {
  expect((await request.get("/api/export")).status()).toBe(401);
  await login(page);
  const res = await page.request.get("/api/export");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toBe("no-store");
});
