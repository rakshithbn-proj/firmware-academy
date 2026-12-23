import { afterAll, beforeEach, expect, it } from "vitest";
import { createStory, deleteStory, getStory, listStories, nextQuestion, practiceHistory, savePractice, saveStory } from "@/lib/db/queries/stories";
import { CRITERIA } from "@/lib/learning/stories";
import { closeDb, freshDb } from "../support/db";

afterAll(closeDb);
beforeEach(freshDb);

const fields = {
  title: "Cold start",
  scope: "cross-team" as const,
  competencies: ["failure" as const],
  situation: "s",
  task: "t",
  action: "a",
  result: "r",
  learning: "l",
};
const scores = (v: number) => Object.fromEntries(CRITERIA.map((c) => [c.id, v]));

it("creates, saves, lists and deletes stories; practice results outlive the story", async () => {
  const id = await createStory(["failure"]);
  expect(await getStory(id)).toMatchObject({ title: "", scope: "component", competencies: ["failure"] });
  expect(await saveStory(id, fields)).toBe(true);
  expect(await saveStory(999, fields)).toBe(false);
  expect(await listStories()).toEqual([expect.objectContaining({ id, ...fields })]);

  expect(await savePractice({ questionId: "failure.1", storyId: id, seconds: 170, scores: { ...scores(2), junk: 1 } })).toBe(12);
  expect(await practiceHistory()).toEqual([expect.objectContaining({ story: "Cold start", points: 12, seconds: 170 })]);
  await deleteStory(id);
  expect(await listStories()).toEqual([]);
  expect(await practiceHistory()).toEqual([expect.objectContaining({ story: null, points: 12 })]);
});

it("rejects unknown questions, unknown stories and incomplete ratings, and moves on to other questions", async () => {
  const ok = { questionId: "failure.1", storyId: null, seconds: 10, scores: scores(1) };
  expect(await savePractice({ ...ok, questionId: "nope.1" })).toBeNull();
  expect(await savePractice({ ...ok, storyId: 5 })).toBeNull();
  expect(await savePractice({ ...ok, scores: { specificity: 2 } })).toBeNull();
  expect(await practiceHistory()).toEqual([]);
  await savePractice(ok);
  await savePractice({ ...ok, questionId: "failure.2" });
  expect((await nextQuestion("failure")).id).toBe("failure.3");
});
