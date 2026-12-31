import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Week 11 in the interactive player: "The story without an "I"".
test("play the behavioural interview lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("senior-behavioural-interviews", "The story without an \"I\"");
  await film("What do they write down?", 4, "none2");
  await film("Four parts", 4, "star");
  await on("Vague or real?");
  for (const [i, value] of ["what was at risk", "what your job was", "how you work", "what it was worth"].entries()) {
    await page.getByTestId(`real-${i}`).click();
    await expect(page.getByTestId("real-values")).toContainText(value);
  }
  await tapNext();
  await answer("The most important part", "can't write anything down", "saved the weekends", "how you decide");
  await film("Same story, one more trap", 5, "sheet");
  await answer("And the hardware lead?", "badly about colleagues", "settle it yourself", "makes the story stronger");
  await aloud("0 of 2000");
});
