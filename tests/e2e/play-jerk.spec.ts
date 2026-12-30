import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Real-time, lesson 1 in the interactive player: "The motor that jerked".
test("play the task scheduling lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("tasks-and-scheduling", "The motor that jerked");
  await film("One after the other", 3, "good");
  await on("Who goes first?");
  for (const [i, says] of ["Every step comes in time", "take turns", "jerks each time"].entries()) {
    await page.getByTestId(`first-${i}`).click();
    await expect(page.getByTestId("first-says")).toContainText(says);
  }
  await tapNext();
  await answer("One more task", "isn't about being important", "they take turns", "least time");
  await film("It still jerks", 5, "fine");
  await answer("Who may switch them off?", "Never wait", "is slow", "microsecond");
  await film("Same motor, one more trap", 4, "none");
  await answer("What do you do?", "One tick is now 10 ms", "waits for 3 ms", "raises an interrupt");
  await aloud("highest priority");
});
