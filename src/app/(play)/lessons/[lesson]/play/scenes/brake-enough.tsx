import { brakes, type Broken } from "@/lib/play/brake-model";
import { Pick } from "./pick";

const CASES: { label: string; broken: Broken; says: string }[] = [
  { label: "Computer", broken: { computer: true }, says: "The computer demands full braking. The **watchdog** notices and stops it. One failure isn't enough." },
  { label: "Watchdog", broken: { watchdog: true }, says: "Nothing happens, and nobody notices. But from now on the computer has **no watcher**." },
  { label: "Computer and watchdog", broken: { computer: true, watchdog: true }, says: "Now nobody stops the computer. It took **two failures** at once, and that's very rare." },
  { label: "Driver chip", broken: { driver: true }, says: "It lets the current through, whatever the computer says. The watchdog can't help. **One failure is enough**." },
];

/** Break parts of the brake and see whether the car brakes by itself. */
export function WhatIsEnough() {
  return (
    <Pick
      id="enough"
      options={CASES.map(({ label, broken, says }) => ({
        label,
        says,
        rows: [{ name: "The car", value: brakes(broken) ? "brakes by itself" : "is fine", tone: brakes(broken) ? "bad" : "good" }],
      }))}
    />
  );
}
