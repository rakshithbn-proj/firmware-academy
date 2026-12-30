import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "This is how the driver sends a job. It **writes** the commands into memory, and then **rings** the doorbell. Nothing wrong with that.",
  "But a write doesn't arrive at once. The CPU collects writes, and may let the doorbell go **first**. For a moment, the memory still has the old bytes.",
  "The GPU hears the bell and reads at once. It finds **old bytes**, and nothing to do. Then the commands arrive, but nobody rings a second time. The job never runs.",
  "Last week, you removed one line: `mb()`. It's a **barrier**: everything before it has to arrive before anything after it may go. Put it back between the two, and the job can't be missed.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".write", ON, ">0.2").to(".ring", ON, ">0.3");
  tl.addLabel("s1").to(".old", ON, ">0.2").to(".new-late", ON, ">0.3");
  tl.addLabel("s2").to(".reads-old", ON, ">0.2").to(".never", ON);
  tl.addLabel("s3").to(".ring, .old, .new-late, .reads-old, .never", OFF).to(".mb", ON).to(".new", ON, ">0.1").to(".ring2", ON, ">0.1").to(".reads-new", ON, ">0.2").to(".runs", ON);
};

/** Lesson film: the doorbell overtakes the commands, and a barrier stops that. */
export function BellFirst({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 190" label="Three rows, for the driver, the memory and the GPU. Time runs to the right.">
      <Rows names={["Driver", "Memory", "GPU"]} />
      <Piece row={0} x={82} w={50} name="write">
        writes
      </Piece>
      <Piece row={0} x={134} w={44} name="ring">
        rings
      </Piece>
      <Piece row={1} x={82} w={156} name="old" tone="fill-danger">
        old bytes
      </Piece>
      <Piece row={1} x={240} w={86} name="new-late">
        commands
      </Piece>
      <Piece row={2} x={180} w={58} name="reads-old" tone="fill-danger">
        reads
      </Piece>
      <Txt x={326} y={176} bold size={14} name="never fill-danger opacity-0 [text-anchor:end]">
        The job never runs
      </Txt>
      <Piece row={0} x={134} w={44} name="mb" tone="fill-text">
        mb()
      </Piece>
      <Piece row={1} x={180} w={146} name="new">
        commands
      </Piece>
      <Piece row={0} x={184} w={44} name="ring2">
        rings
      </Piece>
      <Piece row={2} x={232} w={94} name="reads-new">
        reads, runs
      </Piece>
      <Txt x={326} y={176} bold size={14} name="runs fill-accent opacity-0 [text-anchor:end]">
        The job runs
      </Txt>
    </Film>
  );
}
