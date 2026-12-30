import { Pick } from "./pick";

/** Three orders for the motor step (0.2 ms, every 1 ms) and the display (3 ms). */
export function MotorOrDisplay() {
  return (
    <Pick
      id="first"
      cols="grid-cols-3"
      options={[
        {
          label: "Motor first",
          rows: [
            { name: "Motor step waits", value: "0 ms", tone: "good" },
            { name: "Display is done after", value: "3.8 ms", tone: "good" },
          ],
          says: "Every step comes in time. The display is interrupted three times, and is done a little later. **Nobody sees that**.",
        },
        {
          label: "The same",
          rows: [
            { name: "Motor step waits", value: "up to 1 ms", tone: "bad" },
            { name: "Display is done after", value: "about 4 ms", tone: "good" },
          ],
          says: "With the same priority, they take turns, up to 1 ms each. So a step may have to wait for **the display's turn** to end.",
        },
        {
          label: "Display first",
          rows: [
            { name: "Motor step waits", value: "up to 3 ms", tone: "bad" },
            { name: "Display is done after", value: "3 ms", tone: "good" },
          ],
          says: "The display is done 0.8 ms sooner, and the motor **jerks** each time.",
        },
      ]}
    />
  );
}
