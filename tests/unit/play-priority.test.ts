import { describe, expect, it } from "vitest";
import { mostUrgent, run, schedule, START, stateOf, TASKS, waited } from "@/lib/play/priority-model";

describe("the urgent task that had to wait", () => {
  it("makes Guard wait 14 ms when the most urgent ready task always runs", () => {
    const m = schedule(false);
    expect(m.ran).toEqual([
      { task: "Log", from: 0, to: 1 },
      { task: "Log", from: 1, to: 2 },
      { task: "Copy", from: 2, to: 14 },
      { task: "Log", from: 14, to: 15 },
    ]);
    expect(waited(m)).toBe(14);
  });

  it("makes Guard wait 2 ms when Log is lent its priority", () => {
    const m = schedule(true);
    expect(m).toMatchObject({ asked: 1, got: 3 });
    expect(m.ran.every((r) => r.task === "Log")).toBe(true);
    expect(waited(m)).toBe(2);
  });

  it("only picks tasks that are ready", () => {
    const states = (m: typeof START) => TASKS.map((t) => stateOf(m, t));
    expect(states(START)).toEqual(["asleep", "asleep", "ready"]);
    const woke = run(START, "Log");
    expect(mostUrgent(woke)).toBe("Guard");
    const asked = run(woke, "Guard");
    expect(states(asked)).toEqual(["waiting", "asleep", "ready"]);
    const copy = run(asked, "Log");
    expect(states(copy)).toEqual(["waiting", "ready", "ready"]);
    expect(mostUrgent(copy)).toBe("Copy");
    expect(states(run(copy, "Copy"))).toEqual(["waiting", "done", "ready"]);
  });
});
