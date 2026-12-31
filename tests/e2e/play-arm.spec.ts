import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Real-time, lesson 5 in the interactive player: "The arm that twitched".
test("play the PREEMPT_RT lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("preempt-rt-latency", "The arm that twitched");
  await film("Nearly always on time", 3, "twitch");
  await on("Read the measurement");
  await tapNext(2);
  await expect(step).toContainText("50 times the average");
  await tapNext();
  await answer("Is that enough?", "slow ones are rare", "One late step", "after some hours");
  await film("What PREEMPT_RT changes", 6, "stuck");
  await on("Who goes first?");
  for (const [i, says] of ["The loop comes last", "waiting behind the network", "goes above the loop"].entries()) {
    await page.getByTestId(`prio-${i}`).click();
    await expect(page.getByTestId("prio-says")).toContainText(says);
  }
  await tapNext();
  await film("Same arm, one more trap", 4, "locked");
  await answer("Write it down", "disk is busy", "before the loop starts", "low priority");
  await aloud("PREEMPT_RT");
});
