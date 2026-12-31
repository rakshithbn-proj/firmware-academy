import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Safety, lesson 1 in the interactive player: "The brake that braked by itself".
test("play the safety analysis lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("safety-analysis", "The brake that braked by itself");
  await film("From two sides", 4, "one");
  await on("What is enough?");
  for (const [i, value] of ["is fine", "is fine", "brakes by itself", "brakes by itself"].entries()) {
    await page.getByTestId(`enough-${i}`).click();
    await expect(page.getByTestId("enough-values")).toContainText(value);
  }
  await tapNext();
  await on("What slips through?");
  await tapNext(3);
  await expect(step).toContainText("4 in 10");
  await tapNext();
  await answer("Where do you begin?", "nearly all of that is caught", "watches the computer", "enough by itself");
  await film("Same brake, one more trap", 4, "often");
  await answer("A real second opinion", "wrong together", "stay the same", "two failures at once");
  await aloud("fault tree");
});
