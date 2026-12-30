import { Pick } from "./pick";

/** Three choices of priorities for the loop and the two interrupt handlers. */
export function WhoGoesFirst() {
  return (
    <Pick
      id="prio"
      cols="grid-cols-3"
      options={[
        {
          label: "Loop 40",
          rows: [
            { name: "1. Sensor and network", value: "50" },
            { name: "2. Loop", value: "40", tone: "bad" },
          ],
          says: "The loop comes last. Whenever a lot arrives from the network, the arm has to **wait for it**.",
        },
        {
          label: "Loop 80",
          rows: [
            { name: "1. Loop", value: "80" },
            { name: "2. Sensor and network", value: "50", tone: "bad" },
          ],
          says: "Better, but the loop needs the sensor's value. The sensor's handler may be waiting behind the **network**, and then the loop waits too.",
        },
        {
          label: "Loop 80, sensor 85",
          rows: [
            { name: "1. Sensor", value: "85", tone: "good" },
            { name: "2. Loop", value: "80", tone: "good" },
            { name: "3. Network", value: "50" },
          ],
          says: "The handler you **wait for** goes above the loop. All the others go below. Now nothing from the network can hold up the arm.",
        },
      ]}
    />
  );
}
