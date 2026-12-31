import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Data structures and maths, lesson 2 in the interactive player: "The clock that lost three hours".
test("play the fixed and floating point lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("fixed-and-floating-point", "The clock that lost three hours");
  await film("0.1 doesn't fit", 4, "small");
  await film("The steps get bigger", 5, "whole");
  await on("How wrong is the clock?");
  for (const [i, value] of ["right", "1 s fast", "12 min fast", "3.6 h slow"].entries()) {
    await page.getByTestId(`wrong-${i}`).click();
    await expect(page.getByTestId("wrong-values")).toContainText(value);
  }
  await tapNext();
  await answer("How do you repair it?", "how big the clock is", "count the hours", "Whole numbers aren't rounded");
  await film("Another clock, one more trap", 4, "far");
  await answer("Which line is right?", "0.3125", "rounding is still there", "works with whole numbers");
  await aloud("Fixed point");
});
