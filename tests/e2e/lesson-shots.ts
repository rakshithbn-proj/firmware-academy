import fs from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";

// Playwright's own click: one worker runs several tests, and each test wraps it again.
let click: ((...args: unknown[]) => Promise<void>) | undefined;

/**
 * With LESSON_SHOTS=<dir>, a play test also saves one phone picture of every state it goes through, numbered in order, to
 * <dir>/<lesson>/. "-scrolled" pictures show what was below the fold. The cold-read skill reads them.
 */
export async function takeLessonShots(page: Page) {
  const dir = process.env.LESSON_SHOTS;
  if (!dir) return;
  test.info().setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 760 });

  let count = 0;
  let last = "";
  const shoot = async () => {
    if (page.isClosed()) return; // the worker's next test signs in before it wraps click again
    const lesson = /\/lessons\/([^/]+)\/play/.exec(page.url())?.[1];
    if (!lesson) return;
    await page.waitForTimeout((await page.getByTestId("film").count()) ? 4000 : 400);
    const at = await page.evaluate(() => scrollY);
    const more = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY > 8);
    const image = await page.screenshot({ scale: "css" });
    let below: Buffer | null = null;
    if (more) {
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      below = await page.screenshot({ scale: "css" });
      await page.evaluate((y) => scrollTo(0, y), at);
    }
    const key = image.toString("base64") + (below?.toString("base64") ?? "");
    if (key === last) return;
    last = key;
    const to = path.join(dir, lesson);
    fs.mkdirSync(to, { recursive: true });
    const name = String(++count).padStart(2, "0");
    fs.writeFileSync(path.join(to, `${name}.png`), image);
    if (below) fs.writeFileSync(path.join(to, `${name}-scrolled.png`), below);
  };

  // Every state is photographed just before the test's next tap, so it's finished and nothing gives the answer away.
  const locator = Object.getPrototypeOf(page.locator("body"));
  click ??= locator.click;
  locator.click = async function (...args: unknown[]) {
    await shoot();
    return click!.apply(this, args);
  };
}
