import { describe, expect, it } from "vitest";
import {
  COMPETENCIES,
  COMPETENCY_IDS,
  coverage,
  isTellable,
  pickQuestion,
  QUESTIONS,
  spokenSeconds,
  type StoryFields,
  storyHints,
} from "@/lib/learning/stories";

const story = (s: Partial<StoryFields> = {}): StoryFields => ({
  title: "Cold start",
  scope: "team",
  competencies: ["ownership"],
  situation: "Eight weeks before production, 3 % of units failed to boot at -30 °C.",
  task: "I owned the fix.",
  action: "I logged the supply ramp on 40 boards, found that the flash was read too early, and compared two fixes with the hardware lead. I chose the firmware delay.",
  result: "0 failures in 2000 cold starts.",
  learning: "I now test the slowest supply ramp first.",
  ...s,
});

it("has several questions per competency, with unique ids", () => {
  expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  for (const c of COMPETENCIES) expect(c.questions.length).toBeGreaterThanOrEqual(3);
});

describe("storyHints", () => {
  it("has nothing to say about a sound story", () => expect(storyHints(story())).toEqual([]));
  it("names empty parts and missing competencies", () => {
    expect(storyHints(story({ task: " ", learning: "", competencies: [] }))).toEqual([
      "Still empty: Task, Learning.",
      "Choose at least one competency this story shows.",
    ]);
  });
  it("notices “we”, a result without numbers, and too much background", () => {
    const hints = storyHints(story({ action: "We fixed it and we tested our fix.", result: "It went well." })).join(" ");
    expect(hints).toContain("Make your own part clear");
    expect(hints).toContain("no number");
    expect(hints).toContain("longer than the action");
    expect(storyHints(story({ action: `${story().action} We shipped it.` }))).toEqual([]); // some "we" is fine
  });
  it("estimates speaking time at 140 words per minute", () => {
    const s = story({ situation: "", task: "", result: "", learning: "", action: "word ".repeat(280) });
    expect(spokenSeconds(s)).toBe(120);
    expect(storyHints({ ...s, action: "word ".repeat(560) }).join(" ")).toContain("4.0 minutes");
  });
});

it("covers a competency only with a finished story", () => {
  expect(isTellable(story({ learning: "" }))).toBe(true);
  expect(isTellable(story({ result: "" }))).toBe(false);
  const c = coverage([story(), story({ scope: "cross-team", competencies: ["ownership", "influence"] }), story({ action: "", competencies: ["failure"] })]);
  expect(c.map((x) => x.id)).toEqual(COMPETENCY_IDS);
  const of = (id: string) => c.find((x) => x.id === id);
  expect(of("ownership")).toMatchObject({ stories: 2, crossTeam: 1 });
  expect(of("influence")).toMatchObject({ stories: 1, crossTeam: 1 });
  expect(of("failure")).toMatchObject({ stories: 0 });
});

it("asks the least-used questions first, within a competency if asked", () => {
  const asked: string[] = [];
  for (let i = 0; i < QUESTIONS.length; i++) asked.push(pickQuestion(asked).id);
  expect(new Set(asked).size).toBe(QUESTIONS.length);
  expect(pickQuestion(["failure.1", "failure.3"], "failure").id).toBe("failure.2");
  expect(QUESTIONS).toContain(pickQuestion([], "unknown"));
});
