import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "A float has about **7 digits** in all, before and after the point. When the clock shows 1 second, the next number it can store is only 0.0000001 further on. Very fine steps.",
  "When it shows 300,000 seconds, the digits are used up by the big part. The next number is **0.03125** further on. In between there's nothing.",
  "Now 0.1 is added. The result has to land on a step. The nearest is **0.09375**.",
  "So each tick loses 0.00625 seconds. That's nothing, but it happens 36,000 times an hour: 36,000 × 0.00625 = **225 seconds** in each hour.",
  "And a **whole number**? From 3 the next one is 4, and from 3,600,000 it's 3,600,001. Its step is always exactly 1, however big it gets.",
];
const X = (s: number) => 24 + s * 2200;
const STEPS = [0, 1, 2, 3, 4];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".fine", ON);
  tl.addLabel("s1").to(".line", ON).to(".step", { ...ON, stagger: 0.15 });
  tl.addLabel("s2").to(".want", ON).to(".gets", ON, ">0.4");
  tl.addLabel("s3").to(".loss", ON);
  tl.addLabel("s4").to(".loss", OFF).to(".whole", ON);
};

/** Lesson film: near 300,000 a float has steps of 0.03, so 0.1 becomes 0.09. */
export function BiggerSteps({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 200" label="Above, the fine steps near 1. Below, a line with the wide steps near 300,000.">
      <g className="fine opacity-0">
        <Txt x={16} y={24} bold>
          At 1 s
        </Txt>
        <Txt x={326} y={24} name="[text-anchor:end]">
          next step: 0.0000001
        </Txt>
        <rect x="16" y="34" width="310" height="12" rx="3" className="fill-accent" />
      </g>
      <g className="line opacity-0">
        <Txt x={16} y={76} bold>
          At 300,000 s
        </Txt>
        <Txt x={326} y={76} name="[text-anchor:end]">
          next step: 0.03125
        </Txt>
        <path d="M16 128 H326" strokeWidth="2" className="stroke-muted" />
      </g>
      {STEPS.map((i) => (
        <g key={i} className="step opacity-0">
          <path d={`M${X(i / 32)} 118 v20`} strokeWidth="4" className="stroke-accent" />
          <Txt x={X(i / 32)} y={156} size={12} mid name="fill-muted">
            {["+0", "0.03125", "0.0625", "0.09375", "0.125"][i]}
          </Txt>
        </g>
      ))}
      <path d={`M${X(0.1)} 90 v32 m-5 -8 l5 8 l5 -8`} fill="none" strokeWidth="2.5" className="want stroke-danger opacity-0" />
      <Txt x={X(0.1) + 8} y={102} bold name="want fill-danger opacity-0">
        0.1
      </Txt>
      <circle cx={X(3 / 32)} cy="128" r="9" fill="none" strokeWidth="3" className="gets stroke-danger opacity-0" />
      <Txt x={326} y={190} bold name="loss fill-danger opacity-0 [text-anchor:end]">
        225 s missing in every hour
      </Txt>
      <g className="whole opacity-0">
        <Txt x={16} y={190} bold>
          Whole number
        </Txt>
        <Txt x={326} y={190} bold name="fill-accent [text-anchor:end]">
          next step: always 1
        </Txt>
      </g>
    </Film>
  );
}
