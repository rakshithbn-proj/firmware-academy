import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Real-time, lesson 2 in the interactive player: "The report that was late on paper too".
test("play the schedulability lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("rt-schedulability-analysis", "The report that was late on paper too");
  await film("All at once", 4, "worst");
  await on("Who goes first?");
  for (const [i, values] of [
    ["1. Motor1 of 4 ms", "3. Report10 of 12 ms"],
    ["1. Sensor2 of 6 ms", "2. Motor3 of 4 ms"],
    ["1. Report3 of 12 ms", "3. Sensor7 of 6 ms"],
  ].entries()) {
    await page.getByTestId(`order-${i}`).click();
    for (const v of values) await expect(page.getByTestId("order-values")).toContainText(v);
  }
  await tapNext();
  await on("Work it out on paper");
  await tapNext(4);
  await expect(step).toContainText("Nobody else comes in");
  await tapNext();
  await answer("A day of tests", "never started at the same moment", "simply wrong", "start together");
  await film("Same Report, one more trap", 4, "fifteen");
  await answer("What helps?", "after the deadline", "needs 7 ms and has 6", "some room again");
  await aloud("same time");
});
