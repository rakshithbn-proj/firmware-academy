import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The first version is one endless loop: a motor step, then the display, then a motor step again. Drawing the display takes **3 ms**.",
  "But a motor step is due **every 1 ms**. While the display is drawn, three of them don't come in time. The motor jerks.",
  "So each job becomes a **task**, and the motor gets the higher priority. When a step is due, the scheduler stops the display, runs the step, and lets the display go on.",
];
const MS = [0, 1, 2, 3, 4];
const X = (ms: number) => 78 + ms * 58;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".step0", ON, ">0.2").to(".drawing", ON, ">0.2").to(".step-late", ON, ">0.3");
  tl.addLabel("s1").to(".due", { ...ON, stagger: 0.2 }).to(".late", { ...ON, stagger: 0.3 }).to(".bad", ON);
  tl.addLabel("s2").to(".drawing, .late, .bad, .step-late", OFF).to(".turn", { ...ON, stagger: 0.15 }).to(".good", ON);
};

/** Lesson film: one loop makes the motor wait for the display, two tasks don't. */
export function OneAfterTheOther({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 160" label="Two rows, for the motor and the display. Time runs to the right, five milliseconds.">
      <Rows names={["Motor", "Display"]} />
      <Piece row={0} x={X(0)} w={12} name="step0" />
      <Piece row={1} x={X(0) + 14} w={3 * 58} name="drawing" tone="fill-text">
        draws, 3 ms
      </Piece>
      <Piece row={0} x={X(3) + 16} w={12} name="step-late" />
      {MS.map((ms) => (
        <g key={ms} className="due opacity-0">
          <path d={`M${X(ms)} 104 v10`} strokeWidth="2" className="stroke-muted" />
          <Txt x={X(ms)} y={128} size={12} mid name="fill-muted">
            {ms}
          </Txt>
        </g>
      ))}
      {[1, 2].map((ms) => (
        <Piece key={ms} row={0} x={X(ms)} w={52} name="late" tone="fill-danger">
          late
        </Piece>
      ))}
      <Piece row={0} x={X(3)} w={14} name="late" tone="fill-danger" />
      {MS.slice(1).map((ms) => (
        <Piece key={ms} row={0} x={X(ms)} w={12} name="turn" />
      ))}
      {[0, 1, 2].map((ms) => (
        <Piece key={ms} row={1} x={X(ms) + 14} w={42} name="turn" tone="fill-text">
          draws
        </Piece>
      ))}
      <Piece row={1} x={X(3) + 14} w={36} name="turn" tone="fill-text" />
      <Txt x={326} y={152} bold name="bad fill-danger opacity-0 [text-anchor:end]">
        Three steps late
      </Txt>
      <Txt x={326} y={152} bold name="good fill-accent opacity-0 [text-anchor:end]">
        Every step in time
      </Txt>
    </Film>
  );
}
