import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// GPU, lesson 4 in the interactive player: "The fast chip that had to wait".
test("play the GPU performance lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("gpu-performance-analysis", "The fast chip that had to wait");
  await film("Two times", 5, "decides");
  await on("Who waits for whom?");
  for (const [i, share] of ["1.3 %", "8.0 %", "100 %", "25 %"].entries()) {
    await page.getByTestId(`roof-${i}`).click();
    await expect(page.getByTestId("roof-values")).toContainText(share);
  }
  await tapNext();
  await answer("Make the loop faster", "wait for the same memory", "nobody would notice", "move fewer bytes");
  await film("Same loop, one more trap", 4, "times");
  await on("Read the timeline");
  await tapNext(3);
  await expect(step).toContainText("little left to gain in the kernel");
  await tapNext();
  await answer("What do you change?", "1 % of the whole", "the longest part still decides", "all eleven steps");
  await aloud("two times");
});
