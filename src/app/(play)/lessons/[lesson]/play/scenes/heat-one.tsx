import { heater, hex, lamp, level, START } from "@/lib/play/heat-model";
import { Pick } from "./pick";

const WAYS = [
  { label: "Switch on", code: "CTRL |= 1u << 1;", op: "|", by: 1 << 1, after: START | (1 << 1), says: "The **lamp** goes on. `|` only switches bits on, never off." },
  { label: "Switch off", code: "CTRL &= ~(1u << 0);", op: "&", by: 0xfe, after: START & ~1, says: "The **heater** goes off. `1u << 0` is `0000 0001`, and `~` turns it around: `1111 1110`. And `&` keeps a bit only where that has a **1**." },
  { label: "Turn over", code: "CTRL ^= 1u << 1;", op: "^", by: 1 << 1, after: START ^ (1 << 1), says: "`^` turns a bit over: 0 becomes 1, and 1 becomes 0. The lamp was off, so it goes **on**. Do it again, and it's off. Good for blinking." },
  { label: "Look", code: "if (CTRL & (1u << 0))", op: "&", by: 1, after: START, says: "Is the heater on? `&` keeps only bit 0. It's 1, so **yes**. Nothing is changed." },
];

const bits = (v: number) => v.toString(2).padStart(8, "0").replace(/(....)/, "$1 ");

/** Set, clear, toggle and test one bit of the same register. */
export function OneBit() {
  return (
    <Pick
      id="one"
      options={WAYS.map(({ label, code, after, says }) => ({
        label,
        says,
        rows: [
          { name: "Code", value: code },
          { name: "CTRL after it", value: hex(after) },
        ],
      }))}
    >
      {(n) => {
        const { after: r, op, by } = WAYS[n];
        const out = n === 3 ? START & by : r;
        return (
          <div className="flex flex-col gap-2 text-sm font-semibold">
            <pre className="rounded-xl bg-surface-2 px-3 py-2 font-mono">{`  ${bits(START)}\n${op} ${bits(by)}\n= ${bits(out)}`}</pre>
            <p>{`Heater ${heater(r) ? "on" : "off"}, lamp ${lamp(r) ? "on" : "off"}, level ${level(r)}`}</p>
          </div>
        );
      }}
    </Pick>
  );
}
