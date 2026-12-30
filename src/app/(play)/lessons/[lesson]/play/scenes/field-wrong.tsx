import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, ON } from "./draw";

const CAPTIONS = [
  "Your design is finished, and it's good. But the interviewer asks: \"And when something **goes wrong**?\" In two years in a field, everything happens once.",
  "The chip hangs. A **watchdog**, a small clock of its own, restarts it when it's been silent for too long.",
  "The sensor says -80 degrees. The chip checks whether a value **makes sense**, and marks this one as wrong.",
  "No connection: the values wait in the memory. A bad new program: the sensor goes back to the **old one**. For each failure, you know the answer.",
];
const ROWS = [
  ["Chip hangs", "Watchdog restarts it"],
  ["-80 degrees", "Marked as wrong"],
  ["No connection", "Saved for later"],
  ["Bad program", "Back to the old one"],
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".bad", { ...ON, stagger: 0.2 });
  tl.addLabel("s1").to(".a0", ON);
  tl.addLabel("s2").to(".a1", ON);
  tl.addLabel("s3").to(".a2", ON).to(".a3", ON, ">0.2");
};

/** Lesson film: four failures, and an answer to each. */
export function WhatGoesWrong({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 186" label="Four failures on the left, and what the sensor does about each on the right.">
      {ROWS.map(([bad, answer], i) => (
        <g key={bad}>
          <Box x={8} y={8 + i * 44} w={124} tone="danger" name="bad opacity-0">
            {bad}
          </Box>
          <g className={`a${i} opacity-0`}>
            <Arrow x={136} y={25 + i * 44} dx={26} />
            <Box x={168} y={8 + i * 44} w={164} tone="soft">
              {answer}
            </Box>
          </g>
        </g>
      ))}
    </Film>
  );
}
