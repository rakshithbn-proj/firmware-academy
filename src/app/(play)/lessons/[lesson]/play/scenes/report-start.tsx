import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Run, Scale } from "./report-lanes";
import { Rows } from "./touch-lanes";

const CAPTIONS = [
  "Motor needs 1 ms in every 4. Sensor needs 2 ms in every 6. Report needs 3 ms in every 12. Whoever has the **shortest period** goes first.",
  "Say all three start at the same moment. Motor goes first, then Sensor. Report gets its first millisecond at **3**.",
  "At 4, Motor is due again and gets in before Report. So does Sensor at 6, and Motor at 8. Report is done at **10**.",
  "If they start at different moments, fewer others get in before Report. So **all at once** is the worst case. 10 ms is less than 12, so Report is always in time.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".due", ON, ">0.2");
  tl.addLabel("s1").to(".first", { ...ON, stagger: 0.4 });
  tl.addLabel("s2").to(".then", { ...ON, stagger: 0.35 }).to(".done", ON);
  tl.addLabel("s3").to(".worst", ON, ">0.2");
};

/** Lesson film: three tasks start together, and the last one is done at 10 of 12 ms. */
export function AllAtOnce({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Three rows, for the tasks Motor, Sensor and Report. Time runs from 0 to 12 milliseconds.">
      <Rows names={["Motor", "Sensor", "Report"]} />
      <g className="due opacity-0">
        <Scale y={170} />
      </g>
      <Run row={0} at={0} name="first" />
      <Run row={1} at={1} ms={2} name="first" />
      <Run row={2} at={3} name="first" tone="fill-text" />
      <Run row={0} at={4} name="then" />
      <Run row={2} at={5} name="then" tone="fill-text" />
      <Run row={1} at={6} ms={2} name="then" />
      <Run row={0} at={8} name="then" />
      <Run row={2} at={9} name="then" tone="fill-text" />
      <path d="M284 106 v50" strokeWidth="3" className="done stroke-accent opacity-0" />
      <Txt x={326} y={194} bold name="worst fill-accent opacity-0 [text-anchor:end]">
        Worst case: 10 of 12 ms
      </Txt>
    </Film>
  );
}
