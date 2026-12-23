import { describe, expect, it } from "vitest";
import { layoutDiagram, MAX_DIAGRAM_CHARS, parseDiagram, wrapName, type Box } from "@/lib/learning/diagram";

const links = (text: string) => {
  const d = parseDiagram(text);
  return d.edges.map((e) => [d.nodes[e.from].name, e.both ? "<->" : "->", d.nodes[e.to].name, e.label].join(" ").trim());
};

describe("parseDiagram", () => {
  it("reads links, labels, chains, both-way links and single boxes", () => {
    expect(links("Sensor -> MCU: SPI, 1 kHz")).toEqual(["Sensor -> MCU SPI, 1 kHz"]);
    expect(links("A -> B -> C: only the last")).toEqual(["A -> B", "B -> C only the last"]);
    expect(links("A <-> B")).toEqual(["A <-> B"]);
    expect(parseDiagram("Debug header").nodes).toEqual([{ name: "Debug header", group: null }]);
  });

  it("accepts the arrows a phone keyboard produces, and hyphens inside names", () => {
    for (const arrow of ["->", "-->", "→", "—>", "–>", "--->"]) expect(links(`A ${arrow} B`)).toEqual(["A -> B"]);
    for (const arrow of ["<->", "<-->", "↔", "<—>"]) expect(links(`A ${arrow} B`)).toEqual(["A <-> B"]);
    expect(links("Cortex-M4 -> QSPI-flash")).toEqual(["Cortex-M4 -> QSPI-flash"]);
  });

  it("matches names whatever their case and keeps the first spelling", () => {
    expect(parseDiagram("MCU -> Radio\nmcu -> Flash").nodes.map((n) => n.name)).toEqual(["MCU", "Radio", "Flash"]);
  });

  it("assigns groups, whether the box is new or known", () => {
    const d = parseDiagram("MCU -> Radio\ngroup Safety: mcu, Watchdog\n# group Not: this");
    expect(d.nodes).toEqual([
      { name: "MCU", group: "Safety" },
      { name: "Radio", group: null },
      { name: "Watchdog", group: "Safety" },
    ]);
  });

  it("reports the line of each mistake and keeps the rest", () => {
    const d = parseDiagram(`A -> B\n\nA ->\nA -> A\nMCU: fast\n${"x".repeat(60)}`);
    expect(d.errors.map((e) => e.line)).toEqual([3, 4, 5, 6]);
    expect(d.edges).toHaveLength(1);
  });

  it("limits boxes, links and text", () => {
    const many = parseDiagram(Array.from({ length: 60 }, (_, i) => `n${i}`).join("\n"));
    expect(many.nodes).toHaveLength(40);
    expect(many.errors).toHaveLength(20);
    expect(parseDiagram("A -> B\n".repeat(100)).edges).toHaveLength(80);
    expect(parseDiagram("a".repeat(MAX_DIAGRAM_CHARS) + "\nB").nodes).toHaveLength(0);
  });
});

describe("layoutDiagram", () => {
  const lay = (text: string) => layoutDiagram(parseDiagram(text));
  const hit = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

  const samples = {
    pipeline: "Battery -> PMIC -> MCU\nSensor -> MCU: SPI\nMCU <-> Radio: UART\ngroup Always on: PMIC, MCU",
    cycle: "A -> B\nB -> C\nC -> A: feedback",
    pair: "A -> B: request\nB -> A: reply\nA -> B: log",
    long: "A -> B -> C -> D\nA -> D: bypass\nLonely box with a long descriptive name",
    dense: Array.from({ length: 80 }, (_, i) => `n${(i * 7) % 40} -> n${(i * 11 + 3) % 40}: l${i}`).join("\n"),
    layered: Array.from({ length: 20 }, (_, i) => `n${i} -> n${(i + 1) % 20}`).join("\n"),
  };

  it.each(Object.entries(samples))("places boxes apart and inside the drawing: %s", (_, text) => {
    const l = lay(text);
    l.boxes.forEach((a, i) => l.boxes.slice(i + 1).forEach((b) => expect(hit(a, b)).toBe(false)));
    const all = [...l.boxes, ...l.links.flatMap((k) => k.points.map((p) => ({ ...p, w: 0, h: 0 }))), ...l.links.flatMap((k) => k.label ?? [])];
    for (const b of all) {
      expect(b.x - b.w / 2).toBeGreaterThanOrEqual(0);
      expect(b.y - b.h / 2).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w / 2).toBeLessThanOrEqual(l.width);
      expect(b.y + b.h / 2).toBeLessThanOrEqual(l.height);
    }
    expect(lay(text)).toEqual(l); // same text, same drawing
  });

  it("ends every link at its target box, also when it closes a cycle", () => {
    for (const text of [samples.cycle, samples.pair, samples.long]) {
      const d = parseDiagram(text);
      const l = layoutDiagram(d);
      d.edges.forEach((e, i) => {
        const p = l.links[i].points;
        for (const [box, at] of [[l.boxes[e.from], p[0]], [l.boxes[e.to], p[p.length - 1]]] as const) {
          expect(Math.abs(Math.abs(at.y - box.y) - box.h / 2)).toBeLessThanOrEqual(0.2);
          expect(Math.abs(at.x - box.x)).toBeLessThanOrEqual(box.w / 2);
        }
      });
    }
  });

  it("routes a long link around the box between its ends", () => {
    const { boxes, links } = lay("A -> B -> C\nA -> C");
    const mid = boxes[1];
    const way = links[2].points.slice(1, 3);
    for (const p of way) expect(Math.abs(p.x - mid.x)).toBeGreaterThan(mid.w / 2);
    expect(way[0].x).toBe(way[1].x);
  });

  it("puts inputs above the boxes they feed", () => {
    const { boxes } = lay("A -> B -> C\nA -> C");
    expect(boxes[0].y).toBeLessThan(boxes[1].y);
    expect(boxes[1].y).toBeLessThan(boxes[2].y);
  });

  it("handles nothing to draw", () => {
    expect(lay("").boxes).toEqual([]);
    expect(lay("# only a comment").width).toBe(0);
  });
});

it("wraps names at spaces and cuts long words", () => {
  expect(wrapName("Power management controller")).toEqual(["Power management", "controller"]);
  expect(wrapName("a".repeat(20))).toEqual(["a".repeat(16), "aaaa"]);
});
