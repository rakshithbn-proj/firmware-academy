import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 3, lesson 6 in the interactive player: "The request it trusted".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the TrustZone lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/exception-levels-and-trustzone/play");
  await expect(title(page)).toHaveText("The request it trusted");
  await page.getByRole("button", { name: "Start" }).click();

  const step = page.getByTestId("step");
  const choice = page.getByTestId("choice-result");
  /** Tap both wrong choices, then the right one, and check what each says. */
  const answer = async (first: string, last: string, right: string) => {
    await page.getByTestId("choice-wrong").first().click();
    await expect(choice).toContainText(first);
    await page.getByTestId("choice-wrong").last().click();
    await expect(choice).toContainText(last);
    await page.getByTestId("choice-right").click();
    await expect(choice).toContainText(right);
    await next(page).click();
  };

  await expect(title(page)).toHaveText("Up through the levels");
  await tapNext(page, 4);
  await expect(page.locator("svg .eret")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Two kinds of memory");
  await next(page).click();
  await expect(page.locator("svg .no")).toHaveCSS("opacity", "1");
  await next(page).click();
  await expect(page.locator("svg .yes")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("Asked to hurt itself");
  await tapNext(page, 2);
  await expect(page.locator("svg .over").first()).toHaveCSS("opacity", "1");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("The check that said yes");
  await tapNext(page, 2);
  await expect(page.getByText("0x0000000080000000")).toBeVisible();
  await tapNext(page, 1);
  await expect(step).toContainText("the check says yes");
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the check");
  await answer("passes both parts", "already wrapped", "0x3FFFF000");

  await expect(title(page)).toHaveText("Same request, one more trap");
  await tapNext(page, 2);
  await expect(page.locator("svg .used")).toHaveCSS("opacity", "1");
  await tapNext(page, 2);

  await expect(title(page)).toHaveText("Hold it still");
  await answer("after the second check", "from another core", "Closed");

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("Exception levels");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
