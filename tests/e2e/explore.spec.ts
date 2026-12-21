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
  await expect(citations.first().getByRole("link")).toHaveAttribute("href", `https://github.com/acme/firmware/blob/${SHA}/src/uart.c#L9-L15`);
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
  await expect(page.getByTestId("repo-licence").getByRole("link")).toHaveAttribute("href", `https://github.com/acme/firmware/blob/${SHA}/LICENSE`);

  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main&path=src/gpio.c`);
  await expect(page.getByTestId("file-spdx")).toContainText("SPDX-License-Identifier: GPL-2.0-only OR MIT");

  await page.goto(`/explore/acme/firmware?sha=${SHA}&ref=main&path=src/uart.c`);
  await expect(page.getByTestId("repo-licence")).toContainText("MIT License (MIT)");
  await expect(page.getByTestId("file-spdx")).toHaveCount(0);
});
