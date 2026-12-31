import { Pick } from "./pick";

/** Three resets, from small to big: what's lost, and when each one is enough. */
export function HowBigAReset() {
  return (
    <Pick
      id="reset"
      cols="grid-cols-3"
      options={[
        {
          label: "The job",
          says: "Try this **first**. The driver ends only the job that hangs. Nobody else notices. It's enough if the job is caught in a loop.",
          rows: [
            { name: "Lost", value: "one job", tone: "good" },
            { name: "Others", value: "go on" },
          ],
        },
        {
          label: "Its queue",
          says: "If the job can't be ended, or was never started: restart its queue. Its other jobs are sent again. That's what happened to 88215. Other queues keep running.",
          rows: [
            { name: "Lost", value: "one job" },
            { name: "Others", value: "same queue waits a moment" },
          ],
        },
        {
          label: "The GPU",
          says: "The **last** way. Everything stops, the firmware is loaded again, and the driver sends the other programs' jobs once more. Some programs have to start over.",
          rows: [
            { name: "Lost", value: "maybe more", tone: "bad" },
            { name: "Others", value: "all of them stop" },
          ],
        },
      ]}
    />
  );
}
