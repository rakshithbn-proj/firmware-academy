import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "So the screen gets a queue of its own, with a **higher priority**. The scheduler always looks there first. That should do it.",
  "But the mouse still jumps! The scheduler only chooses when the GPU is **free**. The AI job is already running, and nobody stops it.",
  "So the GPU must be able to **stop a running job**. It saves how far the AI job has got, and puts it aside.",
  "Then it draws the screen, loads what it saved, and the AI job goes on where it was. This is called **preemption**.",
  "Where can it stop? A big job isn't one block. It consists of **pieces**, here 10 ms at most, and the GPU does them one after the other. Each piece has thousands of small steps.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".ai", ON).to(".asks", ON, ">0.3").to(".first", ON);
  tl.addLabel("s1").to(".first", OFF).to(".waits", ON, ">0.2");
  tl.addLabel("s2").to(".waits, .ai", OFF).to(".ai1", ON, "<").to(".save", ON, ">0.3");
  tl.addLabel("s3").to(".draw", ON, ">0.2").to(".ai2", ON, ">0.3").to(".time", ON);
  tl.addLabel("s4").to(".asks, .ai1, .save, .draw, .ai2, .time", OFF).to(".piece", { opacity: 1, duration: 0.2, stagger: 0.15 }).to(".ten", ON);
};

/** Lesson film: priority alone doesn't help while a job is running, preemption does. */
export function OwnQueue({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 146" label="Two rows, for the screen and the GPU. Time runs to the right.">
      <Rows names={["Screen", "GPU"]} />
      <Piece row={1} x={74} w={252} name="ai" tone="fill-text">
        AI job
      </Piece>
      <Piece row={0} x={104} w={40} name="asks">
        new
      </Piece>
      <Txt x={154} y={34} bold name="first fill-accent opacity-0">
        first in line
      </Txt>
      <Piece row={0} x={146} w={180} name="waits" tone="fill-danger">
        still waits
      </Piece>
      <Piece row={1} x={74} w={72} name="ai1" tone="fill-text">
        AI job
      </Piece>
      <Piece row={1} x={148} w={42} name="save" tone="fill-accent-soft" text="fill-text">
        save
      </Piece>
      <Piece row={1} x={192} w={46} name="draw">
        draw
      </Piece>
      <Piece row={1} x={240} w={86} name="ai2" tone="fill-text">
        goes on
      </Piece>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Piece key={i} row={1} x={74 + i * 42.4} w={40} name="piece" tone="fill-text" />
      ))}
      <Txt x={326} y={130} bold size={14} name="ten opacity-0 [text-anchor:end]">
        The AI job in pieces
      </Txt>
      <Txt x={326} y={130} bold size={14} name="time fill-accent opacity-0 [text-anchor:end]">
        In time
      </Txt>
    </Film>
  );
}
