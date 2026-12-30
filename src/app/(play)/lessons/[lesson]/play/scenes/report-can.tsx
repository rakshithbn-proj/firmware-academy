import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Run, Scale } from "./report-lanes";
import { Rows } from "./touch-lanes";

const CAPTIONS = [
  "On paper everything is fine. But in the car, Report is late now and then, and only when many messages arrive on the **CAN bus**, the car's network.",
  "Each message raises an interrupt. Its handler needs up to 1 ms, at most every 10 ms, and an interrupt goes before **every** task. Nobody had put it on the list.",
  "Draw it again, with CAN at the top. It gets in at 0 and at 10. Report is done at **12** instead of 10. Nothing is left.",
  "And the scheduler, which starts the tasks, looks at its clock only once per ms, so tasks may start 1 ms late. At worst, Motor then gets in **4** times and Sensor **3** times: 3 + 4 + 6, and 2 for CAN. That's **15**. Late, on paper too.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".old", { ...ON, stagger: 0.05 });
  tl.addLabel("s1").to(".old", { opacity: 0, duration: 0.3 }, ">0.1").to(".can", { ...ON, stagger: 0.4 }, ">0.2");
  tl.addLabel("s2").to(".new", { ...ON, stagger: 0.25 }).to(".twelve", ON);
  tl.addLabel("s3").to(".twelve", { opacity: 0, duration: 0.2 }).to(".fifteen", ON);
};

/** Lesson film: an interrupt handler is a task too, and Report's margin is gone. */
export function TheForgottenInterrupt({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 254" label="Four rows, for the CAN interrupt, Motor, Sensor and Report. Time runs from 0 to 12 milliseconds.">
      <Rows names={["CAN", "Motor", "Sensor", "Report"]} />
      <Scale y={218} />
      <Run row={0} at={0} name="can" tone="fill-danger" />
      <Run row={0} at={10} name="can" tone="fill-danger" />
      <Run row={1} at={0} name="old" />
      <Run row={2} at={1} ms={2} name="old" />
      <Run row={3} at={3} name="old" tone="fill-text" />
      <Run row={1} at={4} name="old" />
      <Run row={3} at={5} name="old" tone="fill-text" />
      <Run row={2} at={6} ms={2} name="old" />
      <Run row={1} at={8} name="old" />
      <Run row={3} at={9} name="old" tone="fill-text" />
      <Run row={1} at={1} name="new" />
      <Run row={2} at={2} ms={2} name="new" />
      <Run row={1} at={4} name="new" />
      <Run row={3} at={5} name="new" tone="fill-text" />
      <Run row={2} at={6} ms={2} name="new" />
      <Run row={1} at={8} name="new" />
      <Run row={3} at={9} name="new" tone="fill-text" />
      <Run row={3} at={11} name="new" tone="fill-text" />
      <Txt x={326} y={244} bold name="twelve fill-danger opacity-0 [text-anchor:end]">
        12 of 12 ms
      </Txt>
      <Txt x={326} y={244} bold name="fifteen fill-danger opacity-0 [text-anchor:end]">
        15 of 12 ms: late
      </Txt>
    </Film>
  );
}
