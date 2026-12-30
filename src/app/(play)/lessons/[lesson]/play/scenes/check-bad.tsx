import { Pick } from "./pick";

/** Three failures in one plane, how often they may happen, and the level of the software behind them. */
export function HowBad() {
  return (
    <Pick
      id="bad"
      cols="grid-cols-3"
      options={[
        {
          label: "Elevator wrong",
          rows: [
            { name: "At most once in", value: "1,000,000,000 h", tone: "bad" },
            { name: "Level", value: "A", tone: "bad" },
          ],
          says: "The plane could be lost. All planes of one type together may fly for a **billion hours**, and it still shouldn't happen.",
        },
        {
          label: "One display dark",
          rows: [
            { name: "At most once in", value: "100,000 h" },
            { name: "Level", value: "C" },
          ],
          says: "The crew has more work, and the plane is a bit less safe. That may happen **now and then**.",
        },
        {
          label: "Reading light off",
          rows: [
            { name: "At most once in", value: "no limit", tone: "good" },
            { name: "Level", value: "E", tone: "good" },
          ],
          says: "Annoying, not dangerous. No proof is needed. **The effect** decides, not how difficult the code is.",
        },
      ]}
    />
  );
}
