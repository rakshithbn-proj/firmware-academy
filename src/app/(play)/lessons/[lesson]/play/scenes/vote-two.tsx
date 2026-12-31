import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Start with two sensors. One says 2 degrees, the other 50. You see **that** something is wrong. But which one is right? You can't tell.",
  "So the plane has **three**. The third one says 2.1. Now two agree, and the 50 stands alone.",
  "The rule is simple: sort the three values and take the **middle** one. Here that's 2.1.",
  "And if the broken sensor said 1000? Or -1000? It would stand at one end, and the middle would still be a good one. **One wild sensor can't pull it away.**",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".a, .b", ON).to(".who", ON);
  tl.addLabel("s1").to(".who", OFF).to(".c", ON);
  tl.addLabel("s2").to(".sorted", { ...ON, stagger: 0.2 }).to(".pick", ON).to(".takes", ON);
  tl.addLabel("s3").to(".b, .fifty", OFF).to(".b2", ON).to(".thousand", ON);
};

/** Lesson film: two sensors can disagree, three can vote. */
export function TwoArentEnough({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="Three sensors with their values, and below them the values in order.">
      <Box x={12} y={14} w={96} h={42} name="a opacity-0">
        A: 2
      </Box>
      <Box x={122} y={14} w={96} h={42} tone="danger" name="b opacity-0">
        B: 50
      </Box>
      <Box x={122} y={14} w={96} h={42} tone="danger" name="b2 opacity-0">
        B: 1000
      </Box>
      <Box x={232} y={14} w={96} h={42} name="c opacity-0">
        C: 2.1
      </Box>
      <Txt x={115} y={96} mid bold size={15} name="who fill-danger opacity-0">
        Who&apos;s right?
      </Txt>
      <Txt x={12} y={98} bold name="sorted opacity-0">
        In order:
      </Txt>
      <Txt x={110} y={98} mid bold size={16} name="sorted opacity-0">
        2
      </Txt>
      <Txt x={190} y={98} mid bold size={16} name="sorted opacity-0">
        2.1
      </Txt>
      <Txt x={280} y={98} mid bold size={16} name="sorted fifty fill-danger opacity-0">
        50
      </Txt>
      <Txt x={280} y={98} mid bold size={16} name="thousand fill-danger opacity-0">
        1000
      </Txt>
      <rect x="162" y="76" width="56" height="32" rx="8" fill="none" strokeWidth="3" className="pick stroke-accent opacity-0" />
      <Txt x={190} y={142} mid bold name="takes fill-accent opacity-0">
        The middle: 2.1
      </Txt>
    </Film>
  );
}
