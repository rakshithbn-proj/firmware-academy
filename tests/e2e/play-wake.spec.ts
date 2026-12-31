import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// GPU, lesson 1 in the interactive player: "The first job after sleep".
test("play the GPU overview lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("gpu-architecture-overview", "The first job after sleep");
  await film("The way of a job", 5, "done");
  await on("Where is it stuck?");
  for (const [i, says] of ["nobody has fetched them", "The driver has rung", "always 0", "haven't been given any work"].entries()) {
    await page.getByTestId(`look-${i}`).click();
    await expect(page.getByTestId("look-says")).toContainText(says);
  }
  await tapNext();
  await answer("What's broken?", "even fetched", "never got any work", "isn't running");
  await film("Where its firmware went", 4, "done");
  await answer("Where do you repair it?", "hides the mistake", "what sleep is for", "same as switching on");
  await film("Same job, one more trap", 4, "works");
  await answer("When may the job go?", "it takes 11 ms", "rings can be lost", "waits for that message");
  await aloud("command processor");
});
