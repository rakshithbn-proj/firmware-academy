import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Data structures and maths, lesson 3 in the interactive player: "The heater that went cold".
test("play the bit manipulation lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("bit-manipulation", "The heater that went cold");
  await film("Eight bits", 4, "v2");
  await on("One bit");
  for (const [i, value] of ["0x33", "0x30", "0x33", "0x31"].entries()) {
    await page.getByTestId(`one-${i}`).click();
    await expect(page.getByTestId("one-values")).toContainText(value);
  }
  await tapNext();
  await on("Three bits together");
  await tapNext(3);
  await expect(step).toContainText("Write it back once");
  await tapNext();
  await answer("One line is missing", "only switches bits on", "something does change", "clear first");
  await film("Same heater, one more trap", 5, "good");
  await answer("How do you prevent it?", "still come in between", "leaves it on", "set register");
  await aloud("put in");
});
