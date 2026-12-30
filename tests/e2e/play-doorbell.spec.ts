import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

// Week 2, lesson 3 in the interactive player: "The doorbell that rang too early".
const PLAY = "/lessons/coherence-and-barriers/play";
const title = (page: Page) => page.getByTestId("play-title");
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true });

async function tapNext(page: Page, times: number) {
  for (let i = 0; i < times; i++) await next(page).click();
}

test.beforeEach(async ({ page }) => login(page));

test("play the doorbell lesson from context to the lesson check", async ({ page }) => {
  await page.goto(PLAY);
  await expect(title(page)).toHaveText("The doorbell that rang too early");
  await expect(page.getByRole("main")).toContainText("the other reader is a device");
  await page.getByRole("button", { name: "Start" }).click();

  await expect(title(page)).toHaveText("The doorbell overtook the job");
  const caption = page.getByTestId("film-caption");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  await expect(caption).toContainText("from the last job");
  await next(page).click();
  await expect(caption).toContainText("waiting inside the core");
  await next(page).click();
  await expect(caption).toContainText("the doorbell gets out first");
  await next(page).click();
  await expect(caption).toContainText("It finds the old len");
  await next(page).click();
  await expect(caption).toContainText("Too late");
  await expect(page.locator("svg .late")).toHaveCSS("opacity", "1");
  await next(page).click();

  // The five taps of the table in the written lesson.
  await expect(title(page)).toHaveText("Don't the caches agree?");
  const [core0, core1] = [page.getByTestId("core-0"), page.getByTestId("core-1")];
  const said = page.getByTestId("copies-result");
  const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await expect(core0).toContainText("No copy");
  await tap("Core 0 reads");
  await expect(core0).toContainText("Only copy, same as memory");
  await expect(core0).toContainText("Exclusive (E)");
  await tap("Core 1 reads");
  await expect(core0).toContainText("Others may have it too");
  await expect(core1).toContainText("Shared (S)");
  await tap("Core 0 writes");
  await expect(core0).toContainText("Only copy, changed");
  await expect(core0).toContainText("len = 0x1000");
  await expect(core1).toContainText("Invalid (I)");
  await expect(page.getByTestId("copies-end")).toBeHidden();
  await tap("Core 1 reads");
  await expect(said).toContainText("Core 1 reads 0x1000, not an old value.");
  await expect(core0).toContainText("Shared (S)");
  await expect(page.getByTestId("copies-end")).toContainText("They promise nothing about the order of two");
  await tap("Core 1 writes");
  await expect(core0).toContainText("No copy");
  await expect(core1).toContainText("Modified (M)");
  await tap("Start again");
  await expect(core1).toContainText("No copy");
  await expect(page.getByTestId("copies-end")).toBeHidden();
  await next(page).click();

  const step = page.getByTestId("step");
  const result = page.getByTestId("choice-result");
  await expect(title(page)).toHaveText("Put a barrier between");
  await expect(page.getByTestId("thread")).toContainText("0x1000");
  await expect(step).toContainText("waiting inside the core");
  await next(page).click();
  await expect(step).toContainText("a barrier, then the write");
  await next(page).click();
  await expect(step).toContainText("the order holds for devices too");
  await next(page).click();
  await expect(step).toContainText("it gets the right size");
  await expect(page.getByText("It only keeps the order.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Pick the fix");
  await page.getByTestId("choice-wrong").first().click();
  await expect(result).toContainText("Still too early");
  await page.getByTestId("choice-wrong").last().click();
  await expect(result).toContainText("Too late");
  await page.getByTestId("choice-right").click();
  await expect(result).toContainText("In order");
  await next(page).click();

  await expect(title(page)).toHaveText("Same job, one more trap");
  await expect(step).toContainText("That looks safe");
  await next(page).click();
  await expect(step).toContainText("may start a read early");
  await tapNext(page, 2);
  await expect(step).toContainText("But it loaded that one too soon");
  await expect(page.getByText("The driver read out of order.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("A barrier for reads");
  await tapNext(page, 2);
  await expect(step).toContainText("So the core reads copied now");
  await expect(page.getByText("Coming back: status, barrier, result.")).toBeVisible();
  await next(page).click();

  await expect(title(page)).toHaveText("Read it in order");
  await page.getByTestId("choice-wrong").first().click();
  await expect(result).toContainText("before it knows the answer");
  await page.getByTestId("choice-wrong").last().click();
  await expect(result).toContainText("Both reads are below the barrier");
  await page.getByTestId("choice-right").click();
  await expect(result).toContainText("In order");
  await next(page).click();

  await expect(title(page)).toHaveText("Say it aloud");
  await expect(page.getByRole("main")).toContainText("the GPU sometimes runs an old job");
  await page.getByRole("button", { name: "Show an answer" }).click();
  await expect(page.getByTestId("play-answer")).toContainText("I'd suspect ordering");
  await page.getByTestId("play-quiz").click();
  await expect(page.getByRole("heading", { level: 1, name: "Lesson check" })).toBeVisible();
});
