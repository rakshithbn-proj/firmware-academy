import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 7 in the interactive player: "The crash that named its line".
test("play the oops lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("oops-analysis", "The crash that named its line");
  await film("What just happened", 5, "killed");
  await on("Read it from the top");
  await tapNext(4);
  await expect(step).toContainText("0xd bytes from the function's start");
  await tapNext(2);
  await answer("Which line wrote?", "at the very start", "The report says 0x10", "which field");
  await on("From the place to the line");
  await tapNext(2);
  await expect(step).toContainText("Nobody ever took memory");
  await tapNext();
  await film("Same crash, one more trap", 4, "start");
  await answer("Three reports", "broken for a while", "Yours is new", "still healthy");
  await aloud("The call trace shows");
});
