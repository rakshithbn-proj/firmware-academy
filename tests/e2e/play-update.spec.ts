import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// System design, lesson 4 in the interactive player: "The update that went silent".
test("play the bootloader lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("bootloaders-and-ota", "The update that went silent");
  await film("Two places", 4, "note");
  await on("Pull the plug");
  for (const [i, value] of ["the old one", "old or new", "the old one"].entries()) {
    await page.getByTestId(`plug-${i}`).click();
    await expect(page.getByTestId("plug-values")).toContainText(value);
  }
  await tapNext();
  await on("Look before you start");
  await tapNext(3);
  await expect(step).toContainText("all three");
  await tapNext();
  await answer("Which check catches it?", "isn't damaged", "Genuine doesn't mean safe", "oldest version");
  await film("Same update, one more trap", 4, "back");
  await answer("When is it fine?", "no way back", "never be finished", "send a repair");
  await aloud("on trial");
});
