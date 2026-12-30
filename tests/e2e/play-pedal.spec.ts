import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// System design, lesson 1 in the interactive player: "The brake that was late once".
test("play the architecture method lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("system-architecture-method", "The brake that was late once");
  await film("Before the boxes", 4, "fits");
  await film("Just missed", 4, "sum");
  await on("Add it up");
  await tapNext(4);
  await expect(step).toContainText("30 ms");
  await tapNext();
  await on("What makes it faster?");
  for (const [i, value] of ["30 ms", "28 ms", "15 ms"].entries()) {
    await page.getByTestId(`faster-${i}`).click();
    await expect(page.getByTestId("faster-values")).toContainText(value);
  }
  await tapNext();
  await answer("One number for the report", "just miss at once", "every single time", "what can happen");
  await film("Same brake, one more trap", 4, "total");
  await answer("One of 1000 was late", "still need 59 ms", "waiting is", "added up too");
  await aloud("budget");
});
