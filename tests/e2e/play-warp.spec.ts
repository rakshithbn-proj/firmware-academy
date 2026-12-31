import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// GPU, lesson 2 in the interactive player: "The filter that did everything twice".
test("play the SIMT lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("gpu-simt-and-occupancy", "The filter that did everything twice");
  await film("All in step", 4, "dark");
  await on("Who goes which way?");
  for (const [i, says] of ["4 turns", "3 turns", "2 turns"].entries()) {
    await page.getByTestId(`split-${i}`).click();
    await expect(page.getByTestId("split-says")).toContainText(says);
  }
  await tapNext();
  await answer("Make the filter faster", "still needs both turns", "goes through both parts", "all agree");
  await film("While one warp waits", 4, "long");
  await on("How many fit?");
  for (const [i, warps] of [64, 48, 32, 16].entries()) {
    await page.getByTestId(`fit-${i}`).click();
    await expect(page.getByTestId("fit-values")).toContainText(`${warps} of 64`);
  }
  await tapNext();
  await answer("The little counter", "hundreds of clocks", "stay in step", "up to the next step");
  await aloud("occupancy");
});
