import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The mouse runs smoothly now. Then somebody starts a **game**. It draws as many pictures as it can, and uses the screen's queue.",
  "There's always another screen job waiting, and the scheduler always takes those first. The AI job **never gets a turn**.",
  "After ten seconds without any progress, the **driver**, the PC's software for the GPU, thinks that the AI job hangs, and **ends it**. But it has done nothing wrong.",
  "So priority needs a limit. After a while, the others get their turn too, if only a small one. Now the game runs well, **and** the AI job moves forward.",
];

const XS = [74, 116, 158, 200, 242, 284];

const build: Build = (tl) => {
  tl.addLabel("s0");
  XS.slice(0, 3).forEach((_, i) => tl.to(`.g${i}`, { opacity: 1, duration: 0.2 }, ">0.1"));
  tl.addLabel("s1");
  XS.slice(3).forEach((_, i) => tl.to(`.g${i + 3}`, { opacity: 1, duration: 0.2 }, ">0.1"));
  tl.to(".waits", ON, ">0.1");
  tl.addLabel("s2").to(".waits", OFF).to(".ended", ON);
  tl.addLabel("s3").to(".ended, .g2, .g5", OFF).to(".turn", ON).to(".both", ON);
};

/** Lesson film: a queue that's never empty takes the whole GPU, until the scheduler sets a limit. */
export function NeverATurn({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 146" label="Two rows, for the game and the AI job. Time runs to the right.">
      <Rows names={["Game", "AI job"]} />
      {XS.map((x, i) => (
        <Piece key={x} row={0} x={x} w={40} name={`g${i}`}>
          draw
        </Piece>
      ))}
      <Piece row={1} x={74} w={250} name="waits" tone="fill-danger">
        never gets a turn
      </Piece>
      <Piece row={1} x={74} w={250} name="ended" tone="fill-danger">
        ended by the driver
      </Piece>
      {[2, 5].map((i) => (
        <Piece key={i} row={1} x={XS[i]} w={40} name="turn" tone="fill-text">
          runs
        </Piece>
      ))}
      <Txt x={326} y={130} bold size={14} name="both fill-accent opacity-0 [text-anchor:end]">
        Both move forward
      </Txt>
    </Film>
  );
}
