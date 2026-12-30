import { MOTOR, REPORT, SENSOR, worstCase, type Task } from "@/lib/play/report-model";
import { Pick } from "./pick";

const ORDERS: { label: string; tasks: Task[]; says: string }[] = [
  { label: "Motor", tasks: [MOTOR, SENSOR, REPORT], says: "The shortest period first, then the next one. **All three are in time.** If any fixed order works, this one does." },
  { label: "Sensor", tasks: [SENSOR, MOTOR, REPORT], says: "That works here too, but Motor has only 1 ms left." },
  { label: "Report", tasks: [REPORT, MOTOR, SENSOR], says: "Report is done early, which helps nobody. **Sensor is late**: it needs 7 ms and has 6." },
];

/** Who goes first, and when each task is done at the latest. */
export function WhoIsInTime() {
  return (
    <Pick
      id="order"
      cols="grid-cols-3"
      options={ORDERS.map(({ label, tasks, says }) => ({
        label,
        says,
        rows: tasks.map((t, i) => {
          const { done } = worstCase(tasks, i);
          return { name: `${i + 1}. ${t.name}`, value: `${done} of ${t.every} ms`, tone: done > t.every ? "bad" : "good" };
        }),
      }))}
    />
  );
}
