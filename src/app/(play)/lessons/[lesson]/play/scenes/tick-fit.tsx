import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "A chip builds numbers from halves: 1/2, 1/4, 1/8, 1/16 and so on. 0.75 is 1/2 + 1/4. That fits **exactly**.",
  "And 0.1? You take 1/16, then add 1/32, then 1/256. It gets closer and closer, but it **never** gets there.",
  "So a float stops after 24 binary digits, and rounds. What's really stored is 0.1000000015. A **tiny** bit too much.",
  "In 100 hours, that would add up to 0.005 seconds. But the clock is wrong by **three hours**. So there must be something else.",
];
const LINES = ["1/16 = 0.0625", "+ 1/32 = 0.09375", "+ 1/256 = 0.09765...", "+ 1/512 = 0.09960..."];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".fits", ON);
  tl.addLabel("s1").to(".sum", { ...ON, stagger: 0.35 });
  tl.addLabel("s2").to(".kept", ON);
  tl.addLabel("s3").to(".small", ON);
};

/** Lesson film: 0.75 is made of halves, 0.1 isn't. */
export function DoesntFit({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="0.75 as a sum of halves, then 0.1 as a sum that never ends.">
      <Txt x={14} y={28} bold size={15} mono name="fits fill-accent opacity-0">
        0.75 = 1/2 + 1/4
      </Txt>
      <Txt x={14} y={64} bold size={15} mono name="sum opacity-0">
        0.1?
      </Txt>
      {LINES.map((l, i) => (
        <text key={l} x="76" y={64 + i * 24} fontSize="14" className="sum fill-text font-mono opacity-0">
          {l}
        </text>
      ))}
      <Txt x={14} y={168} bold size={15} mono name="kept fill-danger opacity-0">
        float: 0.1000000015
      </Txt>
      <Txt x={14} y={194} bold name="small opacity-0">
        In 100 hours only 0.005 s
      </Txt>
    </Film>
  );
}
