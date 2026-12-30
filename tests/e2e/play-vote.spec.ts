import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Safety, lesson 5 in the interactive player: "The sensor that shouted".
test("play the redundancy lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("redundancy-and-voting", "The sensor that shouted");
  await film("Two aren't enough", 4, "thousand");
  await on("Average or middle?");
  for (const [i, value] of ["2.0", "18.0", "-12.0", "50.0"].entries()) {
    await page.getByTestId(`vote-${i}`).click();
    await expect(page.getByTestId("vote-values")).toContainText(value);
  }
  await tapNext();
  await film("When is it broken?", 4, "stays");
  await answer("Two are left", "wrong in any case", "other sensor is stuck", "not which one");
  await film("Same angle, one more trap", 4, "believed");
  await answer("How do you repair it?", "2.4 seconds apart", "a single spike", "checked before it's used");
  await aloud("middle");
});
