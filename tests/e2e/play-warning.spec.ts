import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Safety, lesson 3 in the interactive player: "The warning that passed every test".
test("play the DO-178C lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("do-178c", "The warning that passed every test");
  await film("From a sentence to a test", 4, "back");
  await on("Three tests, all passed");
  await tapNext(3);
  await expect(step).toContainText("nothing is wrong");
  await tapNext();
  await on("Try a fourth test");
  for (const [i, value] of ["passed", "passed", "mistake found"].entries()) {
    await page.getByTestId(`fourth-${i}`).click();
    await expect(page.getByTestId("fourth-values")).toContainText(value);
  }
  await tapNext();
  await answer("Why that one?", "Running a line isn't enough", "nothing pointed to low", "doesn't look at low");
  await film("Each one by itself", 5, "name");
  await film("Same warning, one more trap", 4, "ask");
  await answer("What do you do with it?", "nobody knows the right answer", "false warnings", "comes before the test");
  await aloud("MC/DC");
});
