import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The step runs on core 1 and always fits its slot. That was tested, with **core 2 switched off**.",
  "Then the log job moves to core 2, to save time. It has nothing to do with the step. But it reads a lot of data, and both cores share **one memory**.",
  "When the step needs something from memory, it now has to **wait** for the log job's data. Measured: about **1.7 times** as slow.",
  "So 413 µs can become about 700, and the slot has 500. If everything the step needs is in its **own cache**, it doesn't have to wait at all. That's why it only happens now and then.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".end", ON).to(".alone", ON, ">0.2").to(".fits", ON);
  tl.addLabel("s1").to(".fits", OFF).to(".log", ON).to(".busy", ON, ">0.2");
  tl.addLabel("s2").to(".alone", OFF).to(".part", { ...ON, stagger: 0.25 }).to(".slower", ON);
  tl.addLabel("s3").to(".slower", OFF).to(".too-long", ON);
};

/** Lesson film: a job on another core slows the step down through the shared memory. */
export function SharedMemory({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 184" label="Three rows, for core 1, core 2 and the memory they share. A line shows where the slot ends.">
      <Rows names={["Core 1", "Core 2", "Memory"]} />
      <Piece row={0} x={80} w={132} name="alone">
        step
      </Piece>
      <Piece row={1} x={80} w={240} name="log" tone="fill-text">
        log job
      </Piece>
      <Piece row={2} x={80} w={240} name="busy" tone="fill-text">
        reads for the log
      </Piece>
      <Piece row={0} x={80} w={50} name="part">
        step
      </Piece>
      <Piece row={0} x={132} w={44} name="part" tone="fill-danger">
        waits
      </Piece>
      <Piece row={0} x={178} w={56} name="part">
        step
      </Piece>
      <Piece row={0} x={248} w={44} name="part" tone="fill-danger">
        waits
      </Piece>
      <Piece row={0} x={294} w={28} name="part" />
      <path d="M240 4 v52" strokeWidth="3" strokeDasharray="5 4" className="end stroke-text opacity-0" />
      <Txt x={326} y={174} bold name="fits fill-accent opacity-0 [text-anchor:end]">
        Done before the slot ends (dashed line)
      </Txt>
      <Txt x={326} y={174} bold name="slower fill-danger opacity-0 [text-anchor:end]">
        1.7 times as slow
      </Txt>
      <Txt x={326} y={174} bold name="too-long fill-danger opacity-0 [text-anchor:end]">
        Up to about 700 µs, the slot has 500
      </Txt>
    </Film>
  );
}
