import { expect, test } from "@playwright/test";
import { plannedLessonSlugs } from "../support/planned";
import { login } from "./helpers";

// A planned lesson the mock-mode specs never generate (learning.spec.ts generates the first one).
const plannedSlug = plannedLessonSlugs(2)[1];

// Runs against a server with no ANTHROPIC_API_KEY and AI_MOCK=0 (see playwright.config.ts).
test.beforeEach(async ({ page }) => login(page));

test("settings and tutor explain that AI is off", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByTestId("ai-mode")).toHaveText("off");
  await expect(page.getByTestId("ai-off-banner")).toBeVisible();
  await page.goto("/tutor");
  await expect(page.getByTestId("ai-off-banner")).toContainText("answers are links and excerpts from your own lessons");
});

test("the offline tutor answers from real lesson sections with links", async ({ page }) => {
  await page.goto("/tutor/new");
  await page.getByLabel("Message the tutor").fill("What causes a UART framing error?");
  await page.getByRole("button", { name: "Send" }).click();
  const answer = page.getByTestId("assistant-message").last();
  await expect(answer).toContainText("The AI tutor is unavailable");
  const link = answer.getByRole("link", { name: /UART: Asynchronous Serial › Error flags/ });
  await expect(link).toHaveAttribute("href", "/lessons/uart-basics#error-flags");
  await link.click();
  await expect(page).toHaveURL("/lessons/uart-basics#error-flags");
  await expect(page.getByRole("heading", { name: "Error flags" })).toBeVisible();
});

test("planned lessons say so and point to related hand-written material", async ({ page }) => {
  await page.goto(`/lessons/${plannedSlug}`);
  const planned = page.getByTestId("planned-lesson");
  await expect(planned).toContainText("Planned lesson — outline only");
  await expect(page.getByTestId("generate-lesson")).toHaveCount(0);
  await expect(planned.getByRole("link").first()).toBeVisible();
});

test("hand-written lessons work fully, without AI buttons", async ({ page }) => {
  await page.goto("/lessons/bit-manipulation");
  await expect(page.getByTestId("start-lesson-check")).toBeVisible();
  await expect(page.getByTestId("ai-actions-off")).toBeVisible();
  await expect(page.getByTestId("generate-quiz")).toHaveCount(0);
});

test("design studio works without AI and says the AI review is unavailable", async ({ page }) => {
  await page.goto("/studio");
  await page.getByTestId("start-battery-data-logger-5").click();
  await page.getByTestId("answer-requirements").fill("140 µA average budget.");
  await page.getByTestId("submit-design").click();
  await expect(page.getByTestId("ai-review-off")).toBeVisible();
  await expect(page.getByTestId("request-review")).toHaveCount(0);
});

test("source lessons can be written by hand when AI is off", async ({ page }) => {
  await page.goto("/explore/new?owner=acme&repo=firmware&sha=0123456789abcdef0123456789abcdef01234567&path=src/uart.c&start=17&end=23");
  await expect(page.getByTestId("explain-ai-off")).toBeVisible();
  await page.getByLabel("Title").fill("Non-blocking receive");
  await page.getByLabel("Your explanation (markdown)").fill("Returns **-1** when RXNE is clear instead of blocking.");
  await page.getByTestId("save-manual-lesson").click();
  await expect(page.getByTestId("source-lesson-body")).toContainText("instead of blocking");
  await expect(page.getByTestId("citations")).toContainText("src/uart.c L17–23");
  await expect(page.getByTestId("citations")).toContainText("return (int)(UART_DR & 0xFFu);");
});

test("the debugging assistant decodes without AI and offers no AI button (PW-20)", async ({ page }) => {
  await page.goto("/debug");
  await expect(page.getByTestId("decode-ai")).toHaveCount(0);
  await page.getByTestId("sample-atomic").click();
  await page.getByTestId("decode").click();
  await expect(page.getByTestId("decoded")).toContainText("Scheduling while atomic");
});

test("drill reviews say AI feedback is unavailable and keep self-scoring (PW-21)", async ({ page }) => {
  await page.goto("/lessons/uds-diagnostics");
  await page.getByTestId("lesson-drill-uds-flash-nrc").getByRole("button", { name: "Timed" }).click();
  await page.getByTestId("drill-answer").fill("NRC 0x31.");
  await page.getByTestId("submit-answer").click();
  await page.getByTestId("drill-confidence-0").click();
  await page.getByTestId("submit-follow-ups").click();
  await expect(page.getByTestId("drill-feedback-off")).toBeVisible();
  await expect(page.getByTestId("request-drill-feedback")).toHaveCount(0);
  await expect(page.getByTestId("drill-self-score")).toBeVisible();
});
