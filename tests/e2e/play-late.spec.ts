import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Data structures and maths, lesson 4 in the interactive player: "The alarm that wasn't allowed to wait".
test("play the kernel timers lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("kernel-timers-and-workqueues", "The alarm that wasn't allowed to wait");
  await film("An alarm for 500 ms", 4, "reset");
  await film("Where does it run?", 4, "stop");
  await on("Pass it on");
  await tapNext(4);
  await expect(step).toContainText("may sleep");
  await tapNext();
  await on("Four tools");
  for (const [i, value] of ["no", "no", "yes", "yes"].entries()) {
    await page.getByTestId(`tools-${i}`).click();
    await expect(page.getByTestId("tools-values")).toContainText(value);
  }
  await tapNext();
  await answer("The temperature", "stop the computer", "where the function runs", "slow and regular");
  await film("Same driver, one more trap", 4, "again");
  await answer("In which order?", "queue the work again", "use it anyway", "starts the others");
  await aloud("work item");
});
