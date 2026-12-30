import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Two years ago, the safety team calculated: the design is safe enough. For that they **assumed** that the comparator is tested at every start.",
  "The sentence stands in their report. But it was never put on the **list of requirements** for the software team.",
  "The software team built a test, and a good one. But it only runs when a **mechanic asks for it**, about every 500 hours. For all they knew, that was fine.",
  "Now, at the end, the safety team looks at the **finished** plane and calculates again. With 500 hours it's 25 times too often. No part is bad. One **sentence** got lost.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".safety", ON).to(".assumed", ON);
  tl.addLabel("s1").to(".way", ON).to(".gap", ON);
  tl.addLabel("s2").to(".software", ON).to(".built", ON);
  tl.addLabel("s3").to(".way", OFF).to(".result", ON);
};

/** Lesson film: an assumption that never became a requirement. */
export function LostSentence({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="The safety team on the left, the software team on the right, and a gap between them.">
      <Box x={10} y={16} w={120} tone="soft" name="safety opacity-0">
        Safety team
      </Box>
      <Box x={210} y={16} w={120} tone="soft" name="software opacity-0">
        Software team
      </Box>
      <Arrow x={134} y={33} dx={70} name="way opacity-0" tone="stroke-danger [stroke-dasharray:6_5]" />
      <Txt x={170} y={72} mid bold name="gap fill-danger opacity-0">
        lost
      </Txt>
      <g className="assumed opacity-0">
        <Txt x={70} y={96} mid>
          tested at
        </Txt>
        <Txt x={70} y={114} mid bold>
          every start
        </Txt>
      </g>
      <g className="built opacity-0">
        <Txt x={270} y={96} mid>
          tested about
        </Txt>
        <Txt x={270} y={114} mid bold>
          every 500 h
        </Txt>
      </g>
      <Txt x={170} y={156} mid bold size={14} name="result fill-danger opacity-0">
        25 times too often
      </Txt>
    </Film>
  );
}
