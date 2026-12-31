import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// GPU, lesson 5 in the interactive player: "The mouse that waited for the big job".
test("play the GPU submission lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("gpu-command-submission", "The mouse that waited for the big job");
  await film("One behind the other", 3, "late");
  await film("A queue of its own", 5, "ten");
  await on("Where may it stop?");
  for (const [i, wait] of ["250 ms", "10 ms", "0.5 ms"].entries()) {
    await page.getByTestId(`stop-${i}`).click();
    await expect(page.getByTestId("stop-values")).toContainText(wait);
  }
  await tapNext();
  await answer("It still jumps, sometimes", "can't stop inside", "The queue isn't full", "a place to stop every 10 ms");
  await film("Same screen, one more trap", 4, "both");
  await answer("Three programs", "it looks dead", "never gets a turn", "time slices");
  await aloud("preemption");
});
