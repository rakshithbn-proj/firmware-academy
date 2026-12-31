import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Safety, lesson 2 in the interactive player: "The wheel that turned by itself".
test("play the ISO 26262 lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("iso-26262-fundamentals", "The wheel that turned by itself");
  await film("Three questions", 4, "letter");
  await on("Which letter?");
  for (const [i, value] of ["= 10", "= 8", "= 6"].entries()) {
    await page.getByTestId(`letter-${i}`).click();
    await expect(page.getByTestId("letter-values")).toContainText(value);
  }
  await tapNext();
  await film("50 milliseconds", 4, "sum");
  await on("How many bad checks?");
  for (const [i, value] of ["22 of 50 ms", "32 of 50 ms", "57 of 50 ms"].entries()) {
    await page.getByTestId(`checks-${i}`).click();
    await expect(page.getByTestId("checks-values")).toContainText(value);
  }
  await tapNext();
  await answer("A slower switch", "whole way", "come from the car", "fault put in on purpose");
  await film("Same wheel, one more trap", 6, "goes-on");
  await answer("One more function", "nobody checks anything", "as much care", "needs its own wall");
  await aloud("safe state");
});
