import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 1 in the interactive player: "The driver that was never called".
test("play the platform driver lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("platform-drivers", "The driver that was never called");
  await film("Who calls probe", 4, "turns");
  await on("What probe asks for");
  await tapNext(2);
  await expect(step).toContainText("switches it on");
  await tapNext(3);
  await film("Loaded, and silent", 3, "silent");
  await answer("Probe is never called", "never runs", "inside probe", "No match, no call");
  await film("Same fan, one more trap", 5, "turns");
  await answer("The clock isn't there yet", "waiting for you", "doesn't try again", "keeps a list");
  await aloud("a device and a driver match");
});
