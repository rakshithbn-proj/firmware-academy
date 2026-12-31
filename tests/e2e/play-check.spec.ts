import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Safety, lesson 4 in the interactive player: "The check that came too rarely".
test("play the ARP4754B lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("arp4754a-arp4761", "The check that came too rarely");
  await film("Where the letter comes from", 4, "step3");
  await on("How bad is it?");
  for (const [i, value] of ["1,000,000,000 h", "100,000 h", "no limit"].entries()) {
    await page.getByTestId(`bad-${i}`).click();
    await expect(page.getByTestId("bad-values")).toContainText(value);
  }
  await tapNext();
  await film("The fault nobody sees", 4, "found");
  await on("How often do you check?");
  for (const [i, value] of ["2 billion h", "1 billion h", "200 million h", "40 million h"].entries()) {
    await page.getByTestId(`often-${i}`).click();
    await expect(page.getByTestId("often-values")).toContainText(value);
  }
  await tapNext();
  await answer("Which check?", "a whole year", "looks normal", "two different numbers on purpose");
  await film("Same check, one more trap", 4, "result");
  await answer("Two weeks to the first flight", "isn't safe enough", "somebody has to notice", "none gets lost");
  await aloud("level A");
});
