import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Data structures and maths, lesson 1 in the interactive player: "The link that wasn't even full".
test("play the performance maths lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("performance-math", "The link that wasn't even full");
  await film("How full is it?", 4, "t12");
  await film("Why a queue forms", 4, "wait");
  await on("Fill it up");
  for (const [i, value] of ["2 ms", "5 ms", "10 ms", "20 ms"].entries()) {
    await page.getByTestId(`fill-${i}`).click();
    await expect(page.getByTestId("fill-values")).toContainText(value);
  }
  await tapNext();
  await on("How many are inside?");
  await tapNext();
  await expect(step).toContainText("only the average");
  await tapNext();
  await expect(step).toContainText("finds no place");
  await tapNext();
  await answer("Messages get lost", "doesn't make the link faster", "box isn't too slow", "queue stays short");
  await film("Same link, one more trap", 4, "rate");
  await answer("How many at a time?", "waiting for answers", "nobody knows which have arrived", "same sum as for the buffer");
  await aloud("rate times time");
});
