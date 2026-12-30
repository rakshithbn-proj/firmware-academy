import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// GPU, lesson 3 in the interactive player: "The red that cost eight times too much".
test("play the GPU memory lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("gpu-memory-hierarchy", "The red that cost eight times too much");
  await film("Never less than a sector", 5, "sum");
  await on("How far apart?");
  for (const [i, share] of ["100 %", "50 %", "25 %", "12.5 %", "12.5 %"].entries()) {
    await page.getByTestId(`apart-${i}`).click();
    await expect(page.getByTestId("apart-values")).toContainText(share);
  }
  await tapNext();
  await answer("A better place for red", "a sector of its own", "just wait longer", "struct of arrays");
  await film("A place that's nearer", 3, "plan");
  await film("Same red, one more trap", 4, "turn-spread");
  await answer("A bigger block", "two times 32", "Eight numbers share", "one bank further");
  await aloud("sectors");
});
