import { expect, test } from "@playwright/test";
import { login } from "./helpers";

// Runs against tests/support/fake-github.mjs (repo acme/firmware), never the real GitHub.
const SHA = "0123456789abcdef0123456789abcdef01234567";

test.beforeEach(async ({ page }) => login(page));

test("browse a repository pinned to a commit and make an AI lesson with validated citations", async ({ page }) => {
  await page.goto("/more");
  await page.getByRole("link", { name: /Source explorer/ }).click();
  await expect(page.getByTestId("curated-repo").first()).toBeVisible();

  await page.getByLabel("Any public repository").fill("https://github.com/acme/firmware");
  await page.getByTestId("open-repo").click();
  await expect(page).toHaveURL(new RegExp(`/explore/acme/firmware\\?sha=${SHA}&ref=main`));
  await expect(page.getByTestId("dir-listing")).toContainText("README.md");

  await page.getByRole("link", { name: "src", exact: true }).click();
  await page.getByRole("link", { name: /uart\.c/ }).click();
  await expect(page.getByText("#define SR_TXE    (1u << 7)")).toBeVisible();

  await page.getByRole("button", { name: "Line 9", exact: true }).click();
  await page.getByRole("button", { name: "Line 15", exact: true }).click();
  await expect(page.getByTestId("selection")).toHaveText("Lines 9–15 (7)");
  await page.getByTestId("make-lesson").click();

  await expect(page.getByTestId("excerpt")).toContainText("void uart_putc(char c)");
  await page.getByTestId("explain-ai").click();

  await expect(page).toHaveURL(/\/explore\/lessons\/\d+$/);
  await expect(page.getByTestId("source-lesson-body")).toContainText("Mock explanation");
  // Whole excerpt + the mock's in-range citation; its out-of-range citation (L65–75) was dropped.
  const citations = page.getByTestId("citations").locator(":scope > li");
  await expect(citations).toHaveCount(2);
  await expect(citations.first().getByRole("link")).toHaveAttribute(
    "href",
    `https://github.com/acme/firmware/blob/${SHA}/src/uart.c#L9-L15`,
  );
  await expect(citations.first()).toContainText("UART_DR = (uint32_t)c;");
  await expect(page.getByTestId("citations")).not.toContainText("L65");

  await page.goto("/explore");
  await expect(page.getByTestId("source-lessons")).toContainText("src/uart.c L9–15");
});

test("GitHub errors are explained", async ({ page }) => {
  await page.goto("/explore/acme/missing");
  await expect(page.getByTestId("explore-error")).toContainText("Not found on GitHub");
  await page.goto("/explore/acme/limited");
  await expect(page.getByTestId("explore-error")).toContainText("rate limit");
  await page.goto(`/explore/acme/firmware?sha=${SHA}&path=src/blob.bin`);
  await expect(page.getByTestId("explore-error")).toContainText("binary");
});

test("attributes code to the repository's licence at the pinned commit, and a file's own SPDX tag (PW-19)", async ({ page }) => {
  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main`);
  await expect(page.getByTestId("repo-licence")).toContainText("MIT License (MIT)");
  await expect(page.getByTestId("repo-licence").getByRole("link")).toHaveAttribute(
    "href",
    `https://github.com/acme/firmware/blob/${SHA}/LICENSE`,
  );

  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main&path=src/gpio.c`);
  await expect(page.getByTestId("file-spdx")).toContainText("SPDX-License-Identifier: GPL-2.0-only OR MIT");

  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main&path=src/uart.c`);
  await expect(page.getByTestId("repo-licence")).toContainText("MIT License (MIT)");
  await expect(page.getByTestId("file-spdx")).toHaveCount(0);
});

test("ask the tutor about selected lines: grounded, cited at the commit, unverified lines flagged (PW-18)", async ({ page }) => {
  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main&path=src/uart.c`);
  await page.getByRole("button", { name: "Line 9", exact: true }).click();
  await page.getByRole("button", { name: "Line 15", exact: true }).click();
  await page.getByTestId("ask-tutor-lines").click();
  await expect(page).toHaveURL(/\/tutor\/new\?owner=acme&repo=firmware/);
  await expect(page.getByTestId("tutor-excerpt")).toContainText("void uart_putc(char c)");
  await expect(page.getByTestId("licence-note")).toContainText("MIT");

  await page.getByLabel("Message the tutor").fill("What does this loop wait for?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/tutor\/\d+$/);
  const reply = page.getByTestId("assistant-message").last();
  await expect(reply.getByRole("link", { name: "L9–L15" })).toHaveAttribute(
    "href",
    `https://github.com/acme/firmware/blob/${SHA}/src/uart.c#L9-L15`,
  );
  await expect(reply).toContainText("outside the attached excerpt, not verified");

  // The thread keeps its source after a reload.
  await page.reload();
  await expect(page.getByTestId("tutor-source")).toContainText("acme/firmware src/uart.c L9–15");
  await expect(page.getByTestId("assistant-message").last().getByRole("link", { name: "L9–L15" })).toBeVisible();
});

test("save a repository, find a file in its index, and see it listed (PW-22)", async ({ page }) => {
  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main`);
  await page.getByTestId("save-repo").click();
  await expect(page.getByTestId("repo-index-status")).toContainText("5 files indexed");
  await expect(page.getByTestId("readme-excerpt")).toHaveText("Fixture repository.");

  await page.getByTestId("find-file").fill("uart");
  await page.getByTestId("find-submit").click();
  await expect(page).toHaveURL(/find=uart/);
  await expect(page.getByTestId("find-hit")).toHaveText(["src/uart.c"]);
  await page.getByTestId("find-hit").click();
  await expect(page.getByText("#define SR_TXE    (1u << 7)")).toBeVisible();

  await page.goto("/explore");
  await expect(page.getByTestId("saved-repo")).toContainText("acme/firmware");
  await expect(page.getByTestId("saved-repo")).toContainText("5 files");
  await page.getByTestId("remove-repo").click();
  await expect(page.getByTestId("saved-repo")).toHaveCount(0);
});

test("make a lesson from two files, with citations checked per file (PW-22)", async ({ page }) => {
  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main&path=src/uart.c`);
  await page.getByRole("button", { name: "Line 9", exact: true }).click();
  await page.getByRole("button", { name: "Line 15", exact: true }).click();
  await page.getByTestId("make-lesson").click();
  await page.getByTestId("add-excerpt").click();

  // The first choice travels along while browsing to the second file.
  await expect(page.getByTestId("collecting")).toContainText("src/uart.c L9–15");
  await page.getByRole("link", { name: "src", exact: true }).click();
  await page.getByRole("link", { name: /gpio\.c/ }).click();
  await expect(page.getByTestId("collecting")).toContainText("src/uart.c L9–15");
  await page.getByRole("button", { name: "Line 2", exact: true }).click();
  await page.getByRole("button", { name: "Line 3", exact: true }).click();
  await expect(page.getByTestId("make-lesson")).toHaveText("Add to the lesson");
  await page.getByTestId("make-lesson").click();

  await expect(page.getByTestId("excerpt")).toHaveCount(2);
  await page.getByRole("link", { name: "Remove src/uart.c L9–15" }).click();
  await expect(page.getByTestId("excerpt")).toHaveCount(1);
  await page.goBack();
  await expect(page.getByTestId("excerpt")).toHaveCount(2);
  await page.getByTestId("explain-ai").click();

  await expect(page).toHaveURL(/\/explore\/lessons\/\d+$/);
  // Both excerpts, and the mock's in-range citation in uart.c. In gpio.c it equals the whole excerpt.
  const citations = page.getByTestId("citations").locator(":scope > li");
  await expect(citations).toHaveCount(3);
  await expect(citations.nth(0)).toContainText("UART_DR = (uint32_t)c;");
  await expect(citations.nth(1)).toContainText("void gpio_toggle");
  await expect(citations.nth(1)).toContainText("SPDX-License-Identifier: GPL-2.0-only OR MIT");
  await expect(citations.nth(1).getByRole("link")).toHaveAttribute("href", `https://github.com/acme/firmware/blob/${SHA}/src/gpio.c#L2-L3`);

  await page.goto("/explore");
  await expect(page.getByTestId("source-lessons")).toContainText("src/uart.c L9–15 + 1 more excerpt");
});

test("search inside the files of a saved repository and open the line (PW-22)", async ({ page }) => {
  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main`);
  await expect(page.getByTestId("content-search")).toHaveCount(0); // needs the index
  await page.getByTestId("save-repo").click();

  await page.getByLabel("Search inside files in this repository").fill("uart_dr");
  await page.getByTestId("grep-submit").click();
  await expect(page.getByTestId("grep-status")).toHaveText("Searched 3 of 3 source and text files in this repository.");
  await expect(page.getByTestId("grep-hit")).toHaveCount(3);
  await page.getByTestId("grep-hit").nth(1).click();
  await expect(page).toHaveURL(/path=src%2Fuart\.c#L14$/);
  await expect(page.locator("#L14")).toBeInViewport();

  await page.getByRole("link", { name: "src", exact: true }).click();
  await page.getByLabel("Search inside files in src/").fill("nothing_like_this");
  await page.getByTestId("grep-submit").click();
  await expect(page.getByTestId("content-search")).toContainText("No match.");

  await page.goto("/explore");
  await page.getByTestId("remove-repo").click();
  await expect(page.getByTestId("saved-repo")).toHaveCount(0);
});
