import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 5 in the interactive player: "The camera that stopped after one picture".
test("play the IOMMU lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("iommu-and-dma-remapping", "The camera that stopped after one picture");
  await film("The gate", 4, "refused");
  await on("Ask the gate");
  const result = page.getByTestId("ask-result");
  for (const [i, says] of ["Goes to 0x8A410040", "Goes to 0x92337000", "Refused", "Refused"].entries()) {
    await page.getByTestId(`ask-${i}`).click();
    await expect(result).toContainText(says);
  }
  await tapNext();
  await on("Read the complaint");
  await tapNext(3);
  await expect(step).toContainText("start of our buffer");
  await tapNext();
  await film("The second picture", 4, "refused");
  await answer("Fix the driver", "really writes there", "isn't in the table", "All pictures arrive");
  await film("Same camera, one more trap", 4, "stop");
  await answer("Another line in the log", "inside the buffer", "its own table", "0x40 too far");
  await aloud("protection");
});
