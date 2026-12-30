import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 3 in the interactive player: "The handler that fell asleep".
test("play the Linux interrupt lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("linux-interrupt-handling", "The handler that fell asleep");
  await film("Who may sleep", 4, "bug");
  await on("The line that slept");
  await tapNext(2);
  await expect(step).toContainText("until the bus is done");
  await tapNext(2);
  await film("Split it in two", 4, "done");
  await answer("Who does what?", "quick look at a clock", "done at once", "slow bus");
  await film("Same sensor, one more trap", 5, "listens");
  await on("The whole request");
  await tapNext(3);
  await expect(step).toContainText("closed until the thread is done");
  await tapNext();
  await answer("The next touch", "hasn't read the sensor yet", "nothing about fingers", "a new touch");
  await aloud("threaded interrupt");
});
