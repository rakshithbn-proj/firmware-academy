import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Here no job is more urgent than another. Time is cut into **slots** of 500 µs, four in a row. A table made beforehand says which job runs in which slot.",
  "A timer starts each slot. The control step runs in slots 1 and 3, the sensors in slot 2, the log in slot 4. Then it starts again.",
  "Nothing is decided while it runs, and no job interrupts another. So it's **the same every time**, and easy to prove.",
  "But every job has to fit. If the step takes longer than its slot, it runs into the **next job's** time, and that one is late.",
];
const X = (slot: number) => 78 + slot * 62;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".slot", { ...ON, stagger: 0.2 });
  tl.addLabel("s1").to(".job", { ...ON, stagger: 0.35 });
  tl.addLabel("s2").to(".same", ON, ">0.2");
  tl.addLabel("s3").to(".same, .job0", OFF).to(".long", ON).to(".over", ON);
};

/** Lesson film: a fixed timetable, and what happens when a job doesn't fit its slot. */
export function Timetable({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 136" label="Four slots in a row, and below them the job that runs in each.">
      <Rows names={["Slot", "Job"]} />
      {[0, 1, 2, 3].map((s) => (
        <Piece key={s} row={0} x={X(s)} w={58} name="slot" tone="fill-accent-soft" text="fill-text">
          {String(s + 1)}
        </Piece>
      ))}
      <Piece row={1} x={X(0)} w={44} name="job job0">
        step
      </Piece>
      <Piece row={1} x={X(1)} w={56} name="job" tone="fill-text">
        sensors
      </Piece>
      <Piece row={1} x={X(2)} w={44} name="job">
        step
      </Piece>
      <Piece row={1} x={X(3)} w={36} name="job" tone="fill-text">
        log
      </Piece>
      <Piece row={1} x={X(0)} w={84} name="long" tone="fill-danger">
        step
      </Piece>
      <Txt x={326} y={126} bold name="same fill-accent opacity-0 [text-anchor:end]">
        The same every time
      </Txt>
      <Txt x={326} y={126} bold name="over fill-danger opacity-0 [text-anchor:end]">
        Too long for its slot
      </Txt>
    </Film>
  );
}
