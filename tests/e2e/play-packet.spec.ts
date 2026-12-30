import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { player } from "./play-steps";

// Linux drivers, lesson 4 in the interactive player: "The packet with the old bytes".
test("play the DMA API lesson from context to the lesson check", async ({ page }) => {
  await login(page);
  const { start, on, film, step, tapNext, answer, aloud } = player(page);
  await start("linux-dma-api", "The packet with the old bytes");
  await film("Written, but not there", 4, "good");
  await film("Hand it over", 4, "cpu");
  await on("Hand it over, in code");
  await tapNext(3);
  await expect(step).toContainText("its own address");
  await tapNext(3);

  await on("Whose buffer is it?");
  const result = page.getByTestId("packet-result");
  const [write, map, send] = ["write", "map", "send"].map((n) => page.getByTestId(`packet-${n}`));
  await write.click();
  await expect(result).toContainText("Memory still has packet 1");
  await map.click();
  await send.click();
  await expect(result).toContainText("sent packet 2. Right.");
  await map.click();
  await expect(page.getByTestId("packet-owner")).toContainText("the CPU's");
  await map.click();
  await write.click();
  await send.click();
  await expect(result).toContainText("That's old");
  await tapNext();

  await answer("Add a time stamp", "already have read", "stays in the cache", "It goes out");
  await film("Same buffer, one more trap", 5, "reads-b");
  await answer("The second packet", "copy of the first packet", "gives the buffer to the card", "The new packet");
  await aloud("ownership");
});
