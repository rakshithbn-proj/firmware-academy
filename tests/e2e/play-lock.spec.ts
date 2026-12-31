import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 6 in the interactive player: "The read that waited for itself".
test("play the kernel locking lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("kernel-locking", "The read that waited for itself");
  await film("One at a time", 5, "added");
  await film("On the same core", 4, "stuck");
  await on("Lock, with interrupts off");
  await tapNext(2);
  await expect(step).toContainText("Now the handler starts");
  await tapNext(3);
  await answer("One more function", "exactly as it did with read()", "one of the two gets lost", "The rule is about the handler");
  await film("Same driver, one more trap", 4, "dead");
  await answer("Two locks", "once a year", "different cores", "One order");
  await aloud("spinning on a lock");
});
