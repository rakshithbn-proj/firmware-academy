import { Pick } from "./pick";

/** Three places to stop a running job: how long the screen waits, and what has to be saved. */
export function WhereToStop() {
  return (
    <Pick
      id="stop"
      cols="grid-cols-3"
      options={[
        {
          label: "After the job",
          says: "Nothing to save, because the job is done. But the screen waits far too long. That's how it was at the start.",
          rows: [
            { name: "Longest wait", value: "250 ms", tone: "bad" },
            { name: "To save", value: "nothing" },
          ],
        },
        {
          label: "After a piece",
          says: "Here a piece takes 10 ms at most. The screen is **in time**, and there's hardly anything to save. As long as all pieces are short.",
          rows: [
            { name: "Longest wait", value: "10 ms", tone: "good" },
            { name: "To save", value: "very little" },
          ],
        },
        {
          label: "Anywhere",
          says: "The shortest wait, whatever the AI program does. But the AI job is in the middle of thousands of calculations. **All the half-done numbers** go to memory, and back again later.",
          rows: [
            { name: "Longest wait", value: "0.5 ms", tone: "good" },
            { name: "To save", value: "many megabytes" },
          ],
        },
      ]}
    />
  );
}
