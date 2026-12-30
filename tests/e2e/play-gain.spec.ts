import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 4, lesson 2 in the interactive player: "The number nobody changed".
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the memory corruption lesson from context to the lesson check", async ({ page }) => {
  await page.goto("/lessons/memory-corruption-debugging/play");
  await expect(title(page)).toHaveText("The number nobody changed");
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

  await expect(title(page)).toHaveText("Nobody writes it");
  await tapNext(page, 3);
  await expect(page.locator("svg .who")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Catch it in the act");
  await tapNext(page, 2);
  await expect(step).toContainText("the very write");
  await tapNext(page, 4);

  await expect(title(page)).toHaveText("The neighbour");
  await tapNext(page, 3);
  await expect(page.locator("svg .zero")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Keep gain safe");
  await answer("may say 0x24", "harder to find", "before the copy");

  await expect(title(page)).toHaveText("Same gain, one more trap");
  await tapNext(page, 3);
  await expect(page.locator("svg .seven")).toHaveCSS("opacity", "1");
  await next(page).click();

  await expect(title(page)).toHaveText("Paint the stack");
  const deeper = page.getByTestId("paint-call");
  const result = page.getByTestId("paint-result");
  for (let i = 0; i < 3; i++) await deeper.click();
  await expect(result).toContainText("2 words");
  await page.getByTestId("paint-return").click();
  await expect(result).toContainText("didn't come back");
  for (let i = 0; i < 4; i++) await deeper.click();
  await expect(result).toContainText("completely full");
  await deeper.click();
  await expect(page.getByTestId("paint-gain")).toContainText("00000007");
  await next(page).click();

  await expect(title(page)).toHaveText("No paint left");
  await answer("one more call", "from the other side", "Room to spare");

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("hardware watchpoint");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
