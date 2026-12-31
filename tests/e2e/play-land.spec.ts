import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// System design, lesson 3 in the interactive player: "The plane that lands alone".
test("play the autoland lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, tapNext, answer, aloud } = player(page);
  await start("autoland-architecture", "The plane that lands alone");
  await film("Who notices?", 4, "nobody");
  await film("And then?", 4, "often");
  await on("How often is it gone?");
  for (const [i, value] of ["100,000 h", "50,000 h", "2.5 billion h"].entries()) {
    await page.getByTestId(`gone-${i}`).click();
    await expect(page.getByTestId("gone-values")).toContainText(value);
  }
  await tapNext();
  await answer("Why pairs at all?", "nobody knows which one is wrong", "One failure mustn't be enough", "Wrong and gone are different");
  await film("The clever part", 4, "yes");
  await film("Same landing, one more trap", 4, "real");
  await answer("What do you change?", "antenna in common", "mustn't be enough", "different way");
  await aloud("pairs");
});
