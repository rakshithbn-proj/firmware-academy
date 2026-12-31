import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Real-time, lesson 3 in the interactive player: "The slot that was always long enough".
test("play the worst-case time lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("deterministic-scheduling-wcet", "The slot that was always long enough");
  await film("A timetable", 4, "over");
  await on("The timetable in C");
  await tapNext(4);
  await expect(step).toContainText("must never happen");
  await tapNext();
  await on("How long does it take?");
  for (const [i, values] of ["249 µs", "144 µs", "413 µs"].entries()) {
    await page.getByTestId(`runs-${i}`).click();
    await expect(page.getByTestId("runs-values")).toContainText(values);
  }
  await tapNext();
  await answer("How long is the slot?", "may take 420", "one is too many", "add a margin");
  await film("Same step, one more trap", 4, "too-long");
  await answer("What helps?", "run at the same time", "switched off too", "worst neighbour");
  await aloud("no longer valid");
});
