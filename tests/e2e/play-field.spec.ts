import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// System design, lesson 2 in the interactive player: "The 45 minutes that ran out".
test("play the design interview lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("embedded-system-design-interviews", "The 45 minutes that ran out");
  await film("45 minutes", 4, "p5");
  await on("Ask first");
  for (const [i, value] of ["2 years", "every 10 minutes", "2 km", "10,000"].entries()) {
    await page.getByTestId(`ask-${i}`).click();
    await expect(page.getByTestId("ask-values")).toContainText(value);
  }
  await tapNext();
  await on("One small calculation");
  await tapNext(4);
  await expect(step).toContainText("88 times");
  await tapNext();
  await answer("The radio is always on", "200 hours", "not just no", "what the wish costs");
  await film("Follow one value", 4, "sleeps");
  await film("Same sensor, one more trap", 4, "a3");
  await answer("Ten minutes left", "survives a winter", "neither of them is finished", "eye on the clock");
  await aloud("one value");
});
