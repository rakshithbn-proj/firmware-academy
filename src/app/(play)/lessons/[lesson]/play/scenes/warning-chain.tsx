import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, ON, Txt } from "./draw";

const CAPTIONS = [
  "It all begins with a sentence, the **requirement**: warn if the plane is low and sinking, or in a stall. **Stall** means: too slow to stay up.",
  "From that sentence somebody writes the **code**.",
  "And from the same sentence somebody else writes the **tests**. Not from the code: a test made from the code would repeat its mistakes.",
  "DO-178C wants it backwards too: for each line and each test you can say **which sentence** it belongs to. A line without a sentence is a question that somebody has to answer.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".req", ON);
  tl.addLabel("s1").to(".code", ON);
  tl.addLabel("s2").to(".test", ON);
  tl.addLabel("s3").to(".back", { ...ON, stagger: 0.2 });
};

/** Lesson film: one requirement leads to code and to tests, and both lead back to it. */
export function SentenceToTest({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 178" label="A requirement at the top, and below it the code and the tests that follow from it.">
      <Box x={60} y={12} w={220} h={44} tone="soft" name="req opacity-0">
        Low and sinking, or a stall
      </Box>
      <g className="code opacity-0">
        <Arrow x={104} y={60} dy={44} />
        <Box x={30} y={110} w={124} h={44}>
          Code
        </Box>
      </g>
      <g className="test opacity-0">
        <Arrow x={236} y={60} dy={44} />
        <Box x={186} y={110} w={124} h={44}>
          Tests
        </Box>
      </g>
      <Arrow x={74} y={106} dy={-44} name="back opacity-0" tone="stroke-accent" />
      <Arrow x={266} y={106} dy={-44} name="back opacity-0" tone="stroke-accent" />
      <Txt x={170} y={90} mid bold name="back fill-accent opacity-0">
        both ways
      </Txt>
    </Film>
  );
}
