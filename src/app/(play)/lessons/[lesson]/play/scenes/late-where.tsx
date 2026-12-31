import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "At this moment, the processor is running some other program, a browser for example. It has nothing to do with your driver.",
  "The timer runs out. Your callback runs **in between**, right on top of the browser. The browser has to wait until it's finished.",
  "The callback starts the reset, and has to wait for the slow bus. Waiting means **sleeping**. Only a **thread** can do that, a piece of running code that the processor can put aside and go on with later. The callback isn't one, it only borrows the browser's time.",
  "The kernel reports a bug, \"scheduling while atomic\". That means: **you may not sleep here**. After that, anything can happen. This time, the whole computer hangs.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".browser", ON);
  tl.addLabel("s1").to(".call", ON);
  tl.addLabel("s2").to(".sleep", ON);
  tl.addLabel("s3").to(".stop", ON);
};

/** Lesson film: the callback runs on top of another program and can't sleep. */
export function WhereItRuns({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 138" label="Two rows: a browser that is running, and the callback that interrupts it.">
      <Rows names={["Browser", "Callback"]} />
      <Piece row={0} x={92} w={86} name="browser" tone="fill-muted">
        runs
      </Piece>
      <Piece row={1} x={180} w={52} name="call">
        reset
      </Piece>
      <Piece row={1} x={234} w={90} name="sleep" tone="fill-danger">
        sleep?
      </Piece>
      <Txt x={326} y={128} bold name="stop fill-danger opacity-0 [text-anchor:end]">
        scheduling while atomic
      </Txt>
    </Film>
  );
}
