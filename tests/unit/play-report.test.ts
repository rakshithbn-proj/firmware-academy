import { describe, expect, it } from "vitest";
import { CAN, MOTOR, REPORT, SENSOR, worstCase } from "@/lib/play/report-model";

const done = (...tasks: Parameters<typeof worstCase>[0]) => tasks.map((_, i) => worstCase(tasks, i).done);

describe("worst-case times, as in the written lesson", () => {
  it("finds Report's 10 ms by guessing 3, 6, 7, 9, 10", () => {
    expect(worstCase([MOTOR, SENSOR, REPORT], 2)).toEqual({ done: 10, tries: [3, 6, 7, 9, 10, 10] });
  });
  it("shows that Report first makes Sensor late", () => {
    expect(done(SENSOR, MOTOR, REPORT)).toEqual([2, 3, 10]);
    expect(done(REPORT, MOTOR, SENSOR)).toEqual([3, 4, 7]);
  });
  it("counts the CAN interrupt, late starts and a shorter Sensor", () => {
    const late = [CAN, { ...MOTOR, jitter: 1 }, { ...SENSOR, jitter: 1 }, REPORT];
    expect(worstCase([CAN, MOTOR, SENSOR, REPORT], 3).done).toBe(12);
    expect(worstCase(late, 3).done).toBe(15);
    expect(worstCase([late[0], late[1], { ...late[2], work: 1 }, REPORT], 3).done).toBe(9);
  });
});
