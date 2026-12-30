import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Interactive lesson 4: "Same message, two readers".
const PLAY = "/lessons/pointers-and-memory-layout/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });
const note = (page: Page) => page.getByTestId("map-note");
const row = (page: Page, at: number) => page.getByTestId(`row-${at}`);

test.beforeEach(async ({ page }) => login(page));

test("play lesson 4: one message, two maps, one struct", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("Same message, two readers");
  await expect(page.getByRole("main")).toContainText("copy 0x1000 bytes, from here");
  await page.getByRole("button", { name: "Start" }).click();

  const caption = page.getByTestId("film-caption");
  await expect(title(page)).toHaveText("One message, two numbers");
  await expect(caption).toContainText("copy our image, 0x1000 bytes");
  await next(page).click();
  await expect(caption).toContainText("The driver never wrote to the ?? boxes");
  await next(page).click();
  await expect(caption).toContainText("It tries to copy 0x23456000 bytes");
  await next(page).click();
  await expect(caption).toContainText("So how can one message give two numbers?");
  await next(page).click();

  await expect(title(page)).toHaveText("The driver's map");
  await expect(note(page)).toContainText("and 7 means copy");
  await page.getByRole("button", { name: "addr" }).click();
  await expect(row(page, 8)).toHaveAttribute("aria-pressed", "true");
  await expect(row(page, 12)).toHaveAttribute("aria-pressed", "true");
  await expect(note(page)).toContainText("0x123456000");
  await row(page, 4).click();
  await expect(note(page)).toContainText("That rule is alignment");
  await row(page, 16).click();
  await expect(note(page)).toContainText("That's little-endian");
  await next(page).click();

  // cmd and addr are placed already. A wrong row explains itself.
  await expect(title(page)).toHaveText("The firmware's map");
  await expect(row(page, 4)).toContainText("addr 0x????????");
  await row(page, 16).click();
  await expect(note(page)).toContainText("That's where the driver put it");
  await row(page, 8).click();
  await expect(row(page, 8)).toContainText("len 0x23456000");
  await expect(note(page)).toContainText("two different maps");
  await next(page).click();

  // One change at a time, each with its reason.
  await expect(title(page)).toHaveText("One map for both");
  await expect(page.getByTestId("maps-8")).toContainText("len");
  await expect(page.getByRole("button", { name: "Name the gaps" })).toHaveCount(0);
  await page.getByRole("button", { name: "Make addr a u64" }).click();
  await expect(page.getByTestId("maps-8")).not.toContainText("len");
  await expect(note(page)).toContainText("so the maps match");
  await page.getByRole("button", { name: "Name the gaps" }).click();
  await expect(page.getByTestId("maps-4")).toContainText("00 00 00 00");
  await page.getByRole("button", { name: "Check the size" }).click();
  await expect(page.getByRole("main")).toContainText("static_assert(sizeof(struct msg) == 24);");
  await next(page).click();

  await expect(title(page)).toHaveText("Why not squeeze the gaps out?");
  for (let i = 0; i < 2; i++) await next(page).click();
  await expect(page.getByTestId("step")).toContainText("4 isn't a multiple of 8");
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the one you'd ship");
  await page.getByTestId("choice-wrong").first().click();
  await expect(page.getByTestId("choice-result")).toContainText("the firmware looks at 8");
  await page.getByTestId("choice-right").click();
  await expect(page.getByTestId("choice-result")).toContainText("Ship it");
  await next(page).click();

  await expect(title(page)).toHaveText("One more trap");
  await expect(page.getByTestId("thread")).toContainText("copy our image, 0x1000 bytes");
  await expect(page.getByTestId("step")).toContainText("copies kernel memory to an app");
  for (let i = 0; i < 2; i++) await next(page).click();
  await expect(page.getByTestId("step")).toContainText("can still hold old data");
  await expect(page.getByRole("main")).toContainText("0xFFFF8881");
  for (let i = 0; i < 2; i++) await next(page).click();
  await expect(page.getByText("old data can't leave through it")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("fixed-width types");
  await expect(page.getByTestId("play-quiz")).toBeVisible();
});
