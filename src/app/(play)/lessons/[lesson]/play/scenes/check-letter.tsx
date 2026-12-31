import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, ON } from "./draw";

const CAPTIONS = [
  "Long before anybody writes code, somebody asks of every function: **what if it goes wrong?** Say the elevator moves wrongly, and nobody notices.",
  "Then the plane could be lost. There's nothing worse. The rules call that **catastrophic**.",
  "So it may happen at most once in **1 billion** flight hours. And **one single fault** must never be enough, however rare it is.",
  "Software that could cause this is **level A**. The letter comes from the danger, not from the code.",
];
const STEPS = ["Elevator wrong, nobody notices", "The plane could be lost", "Once in 1,000,000,000 hours", "Level A"];

const build: Build = (tl) => {
  STEPS.forEach((_, i) => tl.addLabel(`s${i}`).to(`.step${i}`, ON));
};

/** Lesson film: from a wrong elevator to level A. */
export function WhereTheLetterComesFrom({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 208" label="Four boxes from top to bottom, from the fault to the level.">
      {STEPS.map((s, i) => (
        <g key={s} className={`step${i} opacity-0`}>
          {i > 0 && <Arrow x={170} y={i * 52 - 8} dy={12} />}
          <Box x={40} y={8 + i * 52} w={260} tone={i === 1 ? "danger" : i === 3 ? "accent" : "plain"}>
            {s}
          </Box>
        </g>
      ))}
    </Film>
  );
}
