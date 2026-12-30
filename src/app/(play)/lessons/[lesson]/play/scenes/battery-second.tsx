import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "The sensor wakes up, looks at the window, and goes back to sleep. It's awake for **5 ms**, and uses 4000 µA.",
  "Then it sleeps for **995 ms** and uses only 2 µA. After one second, it all starts again.",
  "Spread over the whole second: 4000 µA × 5 ms / 1000 ms = **20 µA**. Sleeping adds 2. So the average is 22 µA.",
  "220 mAh at 22 µA last 10,000 hours. That's **14 months**. Not two years yet, and the four weeks come later.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".axis", ON).to(".awake", ON);
  tl.addLabel("s1").to(".asleep", ON).to(".next", ON, ">0.2");
  tl.addLabel("s2").to(".sum", ON);
  tl.addLabel("s3").to(".life", ON);
};

/** Lesson film: a short time awake, a long time asleep, and the average of both. */
export function OneSecond({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="The current over one second: a narrow high bar, then a long flat line, then the next bar.">
      <g className="axis opacity-0">
        <path d="M16 118 H324" strokeWidth="2" className="stroke-muted" />
      </g>
      <g className="awake opacity-0">
        <rect x="24" y="22" width="10" height="96" rx="2" className="fill-danger" />
        <Txt x={42} y={36} bold>
          awake: 5 ms, 4000 µA
        </Txt>
      </g>
      <g className="asleep opacity-0">
        <rect x="34" y="113" width="260" height="5" className="fill-accent" />
        <Txt x={164} y={102} mid bold>
          asleep: 995 ms, 2 µA
        </Txt>
      </g>
      <rect x="294" y="22" width="10" height="96" rx="2" className="next fill-danger opacity-0" />
      <Txt x={16} y={150} bold size={15} name="sum opacity-0">
        20 + 2 = 22 µA on average
      </Txt>
      <Txt x={16} y={178} bold size={15} name="life fill-danger opacity-0">
        220 mAh: empty after 14 months
      </Txt>
    </Film>
  );
}
