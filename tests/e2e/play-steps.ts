import { expect, type Page } from "@playwright/test";

/** What a lesson's play test does again and again. */
export function player(page: Page) {
  const title = page.getByTestId("play-title");
  const next = page.getByRole("button", { name: "Next", exact: true });
  const choice = page.getByTestId("choice-result");
  const tapNext = async (times = 1) => {
    for (let i = 0; i < times; i++) await next.click();
  };
  return {
    step: page.getByTestId("step"),
    tapNext,
    start: async (slug: string, name: string) => {
      await page.goto(`/lessons/${slug}/play`);
      await expect(title).toHaveText(name);
      await page.getByRole("button", { name: "Start" }).click();
    },
    on: (name: string) => expect(title).toHaveText(name),
    /** Tap through a film. Its last picture must show `last`. */
    film: async (name: string, pictures: number, last: string) => {
      await expect(title).toHaveText(name);
      await tapNext(pictures - 1);
      await expect(page.locator(`svg .${last}`).first()).toHaveCSS("opacity", "1");
      await tapNext();
    },
    /** Tap both wrong choices, then the right one, and check what each says. */
    answer: async (name: string, first: string, last: string, right: string) => {
      await expect(title).toHaveText(name);
      await page.getByTestId("choice-wrong").first().click();
      await expect(choice).toContainText(first);
      await page.getByTestId("choice-wrong").last().click();
      await expect(choice).toContainText(last);
      await page.getByTestId("choice-right").click();
      await expect(choice).toContainText(right);
      await tapNext();
    },
    aloud: async (says: string) => {
      await expect(title).toHaveText("Say it aloud");
      await page.getByRole("button", { name: "Show an answer" }).click();
      await expect(page.getByTestId("play-answer")).toContainText(says);
      await page.getByTestId("play-quiz").click();
      await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
    },
  };
}
