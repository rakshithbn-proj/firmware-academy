import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "This really happened, in **1991**. A system that shoots down missiles counts its time in whole ticks of 0.1 seconds. The count is exact.",
  "To get seconds, it multiplies by 0.1. This system keeps only the first digits of 0.1 and **drops the rest**, without rounding. So its 0.1 is a little too small, by 0.000000095. Let's add up only this mistake.",
  "After 100 hours that's 3,600,000 ticks. Times this tiny mistake: **0.34 seconds**.",
  "A missile flies about 1700 m in a second. So the system looked more than **500 m** away from it. 28 people died. The count was right, the 0.1 wasn't.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".count", ON);
  tl.addLabel("s1").to(".times", ON);
  tl.addLabel("s2").to(".late", ON);
  tl.addLabel("s3").to(".far", ON);
};

/** Lesson film: exact ticks times an inexact 0.1, after 100 hours. */
export function WholeTicksWrongTenth({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="The count of ticks, the 0.1 that is a little too small, and what comes out of it.">
      <g className="count opacity-0">
        <Txt x={16} y={34} bold>
          Ticks, exact
        </Txt>
        <Txt x={324} y={34} bold mono size={15} name="fill-accent [text-anchor:end]">
          3,600,000
        </Txt>
      </g>
      <g className="times opacity-0">
        <Txt x={16} y={70} bold>
          × what&apos;s missing in 0.1
        </Txt>
        <Txt x={324} y={70} bold mono size={15} name="[text-anchor:end]">
          0.000000095
        </Txt>
        <path d="M16 86 H324" strokeWidth="2" className="stroke-muted" />
      </g>
      <g className="late opacity-0">
        <Txt x={16} y={114} bold>
          Missing time
        </Txt>
        <Txt x={324} y={114} bold mono size={15} name="fill-danger [text-anchor:end]">
          0.34 s
        </Txt>
      </g>
      <g className="far opacity-0">
        <Txt x={16} y={150} bold>
          Looks beside the missile by
        </Txt>
        <Txt x={324} y={150} bold mono size={15} name="fill-danger [text-anchor:end]">
          over 500 m
        </Txt>
      </g>
    </Film>
  );
}
