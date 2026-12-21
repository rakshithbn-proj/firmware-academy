import { describe, expect, it } from "vitest";
import { drillsForLesson, getDrill } from "@/lib/learning/drill-bank";
import { AREAS } from "@/lib/learning/concept-map";

// PW-11: MISRA, DO-254, SOTIF, UDS, CAN and AUTOSAR each have an applied drill, linked from their lessons.
const REQUIRED: Record<string, string> = {
  "coding-standards-static-analysis": "misra-code-review",
  "do-254-hardware": "do-254-fpga-review",
  "sotif-iso-21448": "sotif-aeb-triggering",
  "uds-diagnostics": "uds-flash-nrc",
  "can-basics": "can-bus-off-debug",
  "autosar-classic": "autosar-signal-integration",
};

describe("applied practice for the automotive and avionics topics (PW-11)", () => {
  it("each topic's lesson lists its drill", () => {
    for (const [lesson, drill] of Object.entries(REQUIRED)) {
      expect(getDrill(drill), drill).toBeDefined();
      expect(
        drillsForLesson(lesson).map((d) => d.slug),
        lesson,
      ).toContain(drill);
    }
  });

  it("the concept map lists each drill as practice for its topic", () => {
    const practice = AREAS.flatMap((a) => a.concepts.flatMap((c) => c.practice ?? []));
    for (const drill of Object.values(REQUIRED)) expect(practice, drill).toContain(drill);
  });

  it("drillsForLesson returns nothing for a lesson no drill uses", () => {
    expect(drillsForLesson("no-such-lesson")).toEqual([]);
  });
});
