import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// GPU, lesson 6 in the interactive player: "The job that never said done".
test("play the GPU sync lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("gpu-sync-and-recovery", "The job that never said done");
  await film("Every job has a number", 4, "waits");
  await on("Read the log");
  await tapNext(2);
  await expect(step).toContainText("one job is missing");
  await tapNext(2);
  await answer("What happened to 88215?", "could take so long", "looks at the fence by itself", "how the job was sent");
  await film("The bell before the letter", 4, "runs");
  await on("How big a reset?");
  for (const [i, says] of ["Try this first", "That's what happened to 88215", "The last way"].entries()) {
    await page.getByTestId(`reset-${i}`).click();
    await expect(page.getByTestId("reset-says")).toContainText(says);
  }
  await tapNext();
  await film("Same numbers, one more trap", 5, "behind");
  await answer("Is my job done?", "looks smaller", "never equal again", "how far apart");
  await aloud("barrier");
});
