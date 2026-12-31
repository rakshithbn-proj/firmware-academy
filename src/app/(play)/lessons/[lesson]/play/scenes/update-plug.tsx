import { Pick } from "./pick";

const MOMENTS = [
  { label: "Half has arrived", one: "nothing", two: "the old one", bad: true, says: "With one place, the new program is written **over** the old one. Now half of each is there, and neither works. That device is dead." },
  { label: "While writing the note", one: "the new one", two: "old or new", bad: false, says: "With one place, the new program is complete, so it starts. With two, the note is there, or it isn't. The bootloader starts B or A, and **both are complete**. So either is fine." },
  { label: "It never starts right", one: "nothing", two: "the old one", bad: true, says: "The power is fine, all of it has arrived, but the new program is **bad**. With one place there's nothing left to **go back** to." },
];

/** What starts after the power comes back, with one place for the program and with two. */
export function PullThePlug() {
  return (
    <Pick
      id="plug"
      cols="grid-cols-3"
      options={MOMENTS.map(({ label, one, two, bad, says }) => ({
        label,
        says,
        rows: [
          { name: "One place, what starts?", value: one, tone: bad ? "bad" : "good" },
          { name: "Two places, what starts?", value: two, tone: "good" },
        ],
      }))}
    />
  );
}
