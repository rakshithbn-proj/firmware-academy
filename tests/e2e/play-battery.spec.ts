import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// System design, lesson 5 in the interactive player: "The sensor that died after four weeks".
test("play the low-power lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("low-power-design", "The sensor that died after four weeks");
  await film("One second", 4, "life");
  await on("How often does it wake up?");
  for (const [i, value] of ["2 of 730", "417 of 730", "76", "229"].entries()) {
    await page.getByTestId(`often-${i}`).click();
    await expect(page.getByTestId("often-values")).toContainText(value);
  }
  await tapNext();
  await film("How deep?", 4, "less");
  await answer("Which sleep?", "You have 12", "forget the number", "where it stopped");
  await film("Same battery, one more trap", 4, "days");
  await answer("Where do you look first?", "isn't the problem", "waste is still there", "every change");
  await aloud("budget");
});
