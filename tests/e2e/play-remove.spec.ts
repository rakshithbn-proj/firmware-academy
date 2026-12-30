import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 2 in the interactive player: "The handler that outlived its clock".
test("play the managed resources lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("devm-managed-resources", "The handler that outlived its clock");
  await film("Take, and give back", 4, "devm");
  await on("A probe without cleanup");
  await tapNext(2);
  await expect(step).toContainText("everything taken so far");
  await tapNext(2);

  await on("Remove the driver");
  const result = page.getByTestId("remove-result");
  const give = page.getByTestId("give-back");
  await give.click();
  await expect(result).toContainText("The board freezes");
  await page.getByTestId("order-clock").click();
  await give.click();
  await expect(result).toContainText("Nothing happens");
  await give.click();
  await give.click();
  await expect(result).toContainText("nothing went wrong");
  await tapNext();

  await answer("One more thing to take", "given back last", "still writes into it", "given back first");
  await film("Same driver, one more trap", 4, "one");
  await answer("What must not be devm?", "Only the driver uses the clock", "belongs to the driver", "count of its users");
  await aloud("in reverse order");
});
