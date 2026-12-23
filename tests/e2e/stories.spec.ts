import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.beforeEach(async ({ page }) => login(page));

test("a story is written, autosaved, covers a competency and is practised against a question (PW-31)", async ({ page }) => {
  await page.goto("/interview");
  await page.getByTestId("story-bank-link").click();
  await expect(page.getByTestId("stories-covered")).toHaveText("0/8");
  await page.getByTestId("competency-failure").getByRole("button").click();

  await expect(page).toHaveURL(/\/interview\/stories\/\d+$/);
  await expect(page.getByTestId("shows-failure")).toBeChecked();
  await page.getByTestId("story-title").fill("Wrong gain on old boards");
  await page.getByTestId("story-scope").selectOption("cross-team");
  await page.getByTestId("story-situation").fill("My update tripped 200 units in the field.");
  await page.getByTestId("story-task").fill("I owned the release.");
  await page.getByTestId("story-action").fill("We rolled back.");
  await page.getByTestId("story-result").fill("All units ran again.");
  await expect(page.getByTestId("story-hints")).toContainText("Make your own part clear");
  await expect(page.getByTestId("story-hints")).toContainText("no number");
  await page.getByTestId("story-action").fill("I told the customer within the hour, rolled the units back that evening, and added a board check to the bootloader.");
  await page.getByTestId("story-result").fill("All 200 units ran again; the check has stopped 2 wrong images since.");
  await expect(page.getByTestId("story-hints")).not.toContainText("no number");
  await expect(page.getByTestId("story-save-state")).toHaveText("Saved");
  const axe = async () => (await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id);
  expect(await axe()).toEqual([]);
  // Leaving right after typing still saves.
  await page.getByTestId("story-learning").fill("I write assumptions down.");
  await page.getByRole("link", { name: "Story bank" }).click();
  await expect(page.getByTestId("stories-covered")).toHaveText("1/8");
  await page.getByTestId("story-list").getByRole("link", { name: /Wrong gain/ }).click();
  await expect(page.getByTestId("story-learning")).toHaveValue("I write assumptions down.");
  await page.getByRole("link", { name: "Story bank" }).click();

  await page.getByTestId("competency-failure").getByRole("button").click();
  await expect(page).toHaveURL(/practice\?q=failure\.\d$/);
  await expect(page.getByTestId("told-story")).toHaveCount(0); // stories stay hidden while answering
  await page.getByTestId("start-telling").click();
  await page.getByTestId("done-telling").click();
  await expect(page.getByTestId("told-story").locator("option:checked")).toHaveText("Wrong gain on old boards");
  await page.getByTestId("written-story").locator("summary").click();
  await expect(page.getByTestId("written-story")).toContainText("board check");
  await expect(page.getByTestId("save-practice")).toBeDisabled();
  const groups = page.getByTestId("story-rating").getByRole("radiogroup");
  await expect(groups).toHaveCount(6);
  for (let i = 0; i < 6; i++) await groups.nth(i).getByText(i === 0 ? "Partly" : "Yes", { exact: true }).click();
  expect(await axe()).toEqual([]);
  await page.getByTestId("save-practice").click();
  await expect(page.getByTestId("practice-result")).toContainText("11/12");

  await page.goto("/interview/stories");
  await expect(page.getByTestId("story-history")).toContainText("Wrong gain on old boards");
  await page.getByTestId("story-list").getByRole("link", { name: /Wrong gain/ }).click();
  page.on("dialog", (d) => d.accept());
  await page.getByTestId("delete-story").click();
  await expect(page.getByTestId("story-list")).toContainText("No stories yet");
  await expect(page.getByTestId("story-history")).toContainText("No written story");
});
