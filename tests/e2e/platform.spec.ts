import { expect, test } from "@playwright/test";
import { seedExercises } from "../../src/lib/db/seed/exercises-content";
import { login, replaceEditorCode } from "./helpers";

test.beforeEach(async ({ page }) => login(page));

test("coverage page distinguishes complete from planned content", async ({ page }) => {
  await page.goto("/tracks");
  await expect(page.getByRole("link", { name: /Advanced Embedded Linux and Device Drivers/ })).toBeVisible();
  await page.getByTestId("coverage-link").click();
  await expect(page.getByTestId("coverage-summary")).toContainText(/\d+ lessons: \d+ complete, \d+ partial, \d+ planned/);
  await expect(page.getByTestId("coverage-track")).toHaveCount(10);
});

test("notes, bookmarks and history are saved and listed in the library", async ({ page }) => {
  await page.goto("/lessons/volatile-and-mmio");
  await page.getByLabel("New note").fill("Remember: **volatile** is not atomic.");
  await page.getByTestId("save-note").click();
  await expect(page.getByTestId("note")).toContainText("volatile is not atomic");
  await page.getByTestId("bookmark-lesson").click();
  await expect(page.getByTestId("bookmark-lesson")).toHaveText(/Bookmarked/);

  await page.reload();
  await expect(page.getByTestId("note")).toHaveCount(1);
  await expect(page.getByTestId("bookmark-lesson")).toHaveAttribute("aria-pressed", "true");

  await page.goto("/library?tab=notes");
  await expect(page.getByTestId("library-notes")).toContainText("volatile is not atomic");
  await page.goto("/library?tab=bookmarks");
  await expect(page.getByTestId("library-bookmarks")).toContainText("volatile and Memory-Mapped I/O");
  await page.goto("/library?tab=history");
  await expect(page.getByTestId("library-history")).toContainText("volatile and Memory-Mapped I/O");
});

test("a lesson reopens exactly where reading stopped", async ({ page }) => {
  await page.goto("/lessons/pointers-and-memory-layout");
  await page.getByRole("heading", { name: "Endianness", exact: true }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 40);
  // Position is saved ~1.5 s after scrolling stops.
  const saved = page.waitForRequest((r) => r.url().endsWith("/api/reading") && r.method() === "POST");
  await saved;
  await page.waitForTimeout(300);
  await page.goto("/");
  await page.goto("/lessons/pointers-and-memory-layout");
  await expect(page.getByTestId("resumed")).toContainText("Resumed at:");
  await expect(page.getByRole("heading", { name: "Endianness", exact: true })).toBeInViewport();
});

test("coding exercise: failing and passing runs through the isolated runner", async ({ page }) => {
  const ex = seedExercises.find((e) => e.slug === "field-insert-extract")!;
  await page.goto("/practice");
  await page.getByTestId("practice-exercises").click();
  await page.getByRole("link", { name: /Insert and extract register fields/ }).click();

  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("run-result")).toContainText("Some tests failed");
  // The run also refreshes the page (the latest run appears under "Code review"); let that settle.
  await expect(page.getByTestId("code-review")).toContainText("failed");

  // CodeMirror (PW-23): highlighted, line-numbered; typing goes into its content element.
  const cm = page.getByTestId("code-editor-cm");
  await expect(cm).toHaveAttribute("data-ready", "1");
  await expect(cm.locator(".cm-lineNumbers")).toBeVisible();
  await replaceEditorCode(page, ex.solution);
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("run-result")).toContainText("All tests passed");
  await expect(page.getByTestId("run-result")).toContainText("+30 XP");

  // AI review of the latest run (PW-21, mock): line references outside the code are dropped.
  await expect(page.getByTestId("code-review")).toContainText("passed");
  await page.getByTestId("request-code-review").click();
  await expect(page.getByTestId("code-review-summary")).toContainText("AI mock mode");
  await expect(page.getByTestId("code-review-issue")).toHaveCount(2);

  // Draft persisted; solved state shows in the list and on the practice hub.
  await page.reload();
  // The plain-text editor shows the exact saved draft, and the choice is remembered.
  await page.getByTestId("editor-plain-toggle").click();
  await expect(page.getByTestId("code-editor")).toHaveValue(ex.solution);
  await page.reload();
  await expect(page.getByTestId("code-editor")).toHaveValue(ex.solution);
  await page.getByTestId("editor-plain-toggle").click();
  await expect(page.getByTestId("code-editor-cm")).toHaveAttribute("data-ready", "1");
  await page.goto("/practice");
  await expect(page.getByTestId("practice-exercises")).toContainText(`1/${seedExercises.length} solved`);
  await page.goto("/lessons/bit-manipulation");
  await expect(page.getByTestId("lesson-exercises")).toContainText("Insert and extract register fields");
});

test("memory checks point at the overflow in a buggy parser", async ({ page }) => {
  await page.goto("/exercises/fix-frame-parser");
  await page.getByTestId("sanitize").check();
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("run-result")).toContainText("Crashed", { timeout: 15_000 });
  await expect(page.getByTestId("run-result")).toContainText("out of bounds");
});

test("a C++ exercise compiles as C++20 and passes", async ({ page }) => {
  const ex = seedExercises.find((e) => e.slug === "cpp-irq-guard")!;
  await page.goto(`/exercises/${ex.slug}`);
  await expect(page.getByText("C++20", { exact: true })).toBeVisible();
  await expect(page.getByText("solution.hpp", { exact: true })).toBeVisible();
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("run-result")).toContainText("Some tests failed", { timeout: 15_000 });
  await replaceEditorCode(page, ex.solution);
  await page.getByTestId("run-tests").click();
  await expect(page.getByTestId("run-result")).toContainText("All tests passed", { timeout: 15_000 });
});

test("exercise code survives losing the connection, leaving the page and a reload", async ({ page, context }) => {
  const url = "/exercises/power-of-two-and-popcount";
  const status = page.getByTestId("editor-status");
  const editor = page.getByTestId("code-editor-cm").locator(".cm-content");
  const drafts = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("fa-exercise-")).length);
  await page.goto(url);

  // Offline: the failed save is repeated by itself once the connection is back.
  await replaceEditorCode(page, "// typed offline");
  await context.setOffline(true);
  await page.waitForTimeout(3000); // past the 2 s autosave, which fails
  await expect(status).toHaveText("Editing…");
  await context.setOffline(false);
  await expect(status).toHaveText("Saved", { timeout: 15_000 });
  expect(await drafts()).toBe(0);

  // A reload before the autosave restores the code from this device, then saves it.
  await replaceEditorCode(page, "// reloaded at once");
  await page.reload();
  await expect(editor).toHaveText("// reloaded at once");
  await expect(status).toHaveText("Saved", { timeout: 10_000 });
  expect(await drafts()).toBe(0);

  // Signing out removes what was only on this device.
  await replaceEditorCode(page, "// not saved yet");
  await page.goto("/settings");
  expect(await drafts()).toBe(1);
  await page.getByTestId("logout").click();
  await expect(page).toHaveURL(/\/login/);
  expect(await drafts()).toBe(0);
});

test("the exercise editor keeps fast typing, autosaves edits back to the original, and resets", async ({ page }) => {
  const starter = seedExercises.find((e) => e.slug === "crc8-frame-check")!.starter;
  await page.goto("/exercises/crc8-frame-check");
  const status = page.getByTestId("editor-status");
  const typed = "int abcdefghijklmnopqrstuvwxyz0123456789 = 42;";
  await replaceEditorCode(page, "x");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type(typed); // no delay: keystrokes outrun React renders
  await expect(status).toHaveText("Editing…");
  await expect(status).toHaveText("Saved", { timeout: 10_000 });
  await page.getByTestId("editor-plain-toggle").click();
  await expect(page.getByTestId("code-editor")).toHaveValue(typed);
  await page.getByTestId("editor-plain-toggle").click();

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(status).toHaveText("Editing…");
  await expect(page.getByTestId("code-editor-cm").locator(".cm-content")).not.toContainText("abcdef");
  await expect(status).toHaveText("Saved", { timeout: 10_000 });
  await page.reload();
  await page.getByTestId("editor-plain-toggle").click();
  await expect(page.getByTestId("code-editor")).toHaveValue(starter);
});

test("hints and the reference solution are revealed on request", async ({ page }) => {
  await page.goto("/exercises/crc8-frame-check");
  await page.getByTestId("show-hint").click();
  await expect(page.getByText("XOR each byte into the CRC")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByTestId("reveal-solution").click();
  await expect(page.getByTestId("solution")).toContainText("0x07u");
});

test("a note is deleted only after a confirmation, and any section can be bookmarked while reading", async ({ page }) => {
  await page.goto("/lessons/dma");
  await page.getByLabel("New note").fill("Delete me");
  await page.getByTestId("save-note").click();
  await expect(page.getByTestId("note")).toHaveCount(1);
  page.once("dialog", (d) => d.dismiss());
  await page.getByTestId("note").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("note")).toHaveCount(1);
  page.once("dialog", (d) => d.accept());
  await page.getByTestId("note").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByTestId("note")).toHaveCount(0);

  await page.getByRole("heading", { name: "When things go wrong" }).evaluate((h) => h.scrollIntoView());
  await expect(page.getByTestId("bookmark-section")).toBeInViewport();
  // Wait for the position to be saved: the refresh after bookmarking then carries it, and must not restore it again.
  await (await page.waitForRequest((r) => r.url().endsWith("/api/reading") && r.method() === "POST")).response();
  await page.getByTestId("bookmark-section").click();
  await expect(page.getByText("Saved “When things go wrong”")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("resumed")).toHaveCount(0);
});

test("Practice stays the active tab on the plan and interview pages", async ({ page }) => {
  for (const path of ["/plan", "/interview"]) {
    await page.goto(path);
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Practice" })).toHaveAttribute("aria-current", "page");
  }
});
