import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The barrier is back, and all is well. For months. The job numbers have 32 bits, so the biggest one is `0xFFFFFFFF`. After that, the next job is number **0**.",
  "The driver waits for job `0xFFFFFFFF`. The GPU has finished it, and also 0 and 1. So the fence says **1**.",
  "The driver asks: is 1 at least `0xFFFFFFFF`? **No.** So it thinks the job isn't done, and waits. After ten seconds, it resets a GPU that's perfectly fine.",
  "So count the steps instead. From `0xFFFFFFFF` to 0 is one step, and to 1 is two. A **subtraction** with 32 bits gives just that: 1 - `0xFFFFFFFF` = 2. The fence is **2 ahead**, so the job is done.",
  "And a job that isn't done yet? The driver waits for job **0**, and the fence still says `0xFFFFFFFF`. That's one behind, so the subtraction gives **-1**. (In C, the result needs a type that can be negative: `int32_t`.) Below 0 means: **not done yet**.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".jobs", ON, ">0.2");
  tl.addLabel("s1").to(".mine", ON, ">0.2").to(".fence", ON, ">0.2");
  tl.addLabel("s2").to(".wrong", ON, ">0.2");
  tl.addLabel("s3").to(".wrong", OFF).to(".right", ON);
  tl.addLabel("s4").to(".right, .mine, .fence", OFF).to(".next, .old", ON).to(".behind", ON, ">0.2");
};

const NUMBERS = ["FFFFFFFE", "FFFFFFFF", "00000000", "00000001"];

/** Lesson film: a 32-bit job number starts again at 0, and a plain comparison gets it wrong. */
export function StartsAgain({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 178" label="Four job numbers in the order they were sent. The numbers start again at 0 in the middle.">
      {NUMBERS.map((n, i) => (
        <Box key={n} x={8 + i * 82} y={36} w={78} h={36} name="jobs opacity-0" mono size={12}>
          {n}
        </Box>
      ))}
      <g className="mine opacity-0">
        <Txt x={129} y={24} mid bold name="fill-accent">
          waits for
        </Txt>
        <rect x="90" y="36" width="78" height="36" rx="8" fill="none" strokeWidth="3" className="stroke-accent" />
      </g>
      <g className="fence opacity-0">
        <Txt x={293} y={24} mid bold>
          fence
        </Txt>
        <rect x="254" y="36" width="78" height="36" rx="8" fill="none" strokeWidth="3" className="stroke-text" />
      </g>
      <g className="wrong opacity-0">
        <Txt x={14} y={114} mono bold size={14}>
          {"1 >= FFFFFFFF ?"}
        </Txt>
        <Txt x={14} y={142} bold size={14} name="fill-danger">
          No, so it keeps waiting
        </Txt>
      </g>
      <g className="right opacity-0">
        <Txt x={14} y={114} mono bold size={14}>
          1 - FFFFFFFF = 2
        </Txt>
        <Txt x={14} y={142} bold size={14} name="fill-accent">
          2 ahead, so the job is done
        </Txt>
      </g>
      <g className="next opacity-0">
        <Txt x={211} y={24} mid bold name="fill-accent">
          waits for
        </Txt>
        <rect x="172" y="36" width="78" height="36" rx="8" fill="none" strokeWidth="3" className="stroke-accent" />
      </g>
      <g className="old opacity-0">
        <Txt x={129} y={24} mid bold>
          fence
        </Txt>
        <rect x="90" y="36" width="78" height="36" rx="8" fill="none" strokeWidth="3" className="stroke-text" />
      </g>
      <g className="behind opacity-0">
        <Txt x={14} y={114} mono bold size={14}>
          FFFFFFFF - 0 = -1
        </Txt>
        <Txt x={14} y={142} bold size={14}>
          1 behind, so not done yet
        </Txt>
      </g>
    </Film>
  );
}
