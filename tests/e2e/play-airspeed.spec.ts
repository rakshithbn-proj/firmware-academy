import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Real-time, lesson 4 in the interactive player: "The airspeed that was too old".
test("play the ARINC 653 lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("arinc-653-partitioning", "The airspeed that was too old");
  await film("Everyone has a window", 5, "half");
  await on("Does it get enough?");
  for (const [i, value] of ["0 of 6 ms", "5 of 6 ms", "8 of 6 ms"].entries()) {
    await page.getByTestId(`enough-${i}`).click();
    await expect(page.getByTestId("enough-values")).toContainText(value);
  }
  await tapNext();
  await answer("A fourth program", "gets nothing", "stay empty", "in every period");
  await film("The way of the airspeed", 4, "valid");
  await film("Same airspeed, one more trap", 4, "invalid");
  await answer("What do you repair?", "read at the right moment", "old speed", "longer window");
  await aloud("partition");
});
