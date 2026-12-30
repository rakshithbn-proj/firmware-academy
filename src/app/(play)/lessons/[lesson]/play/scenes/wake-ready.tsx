import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The driver now loads the firmware when the laptop wakes up. But one laptop in a hundred **still freezes**. What's left?",
  "Loaded doesn't mean running. First, another small processor checks that the firmware is **genuine**. Then it has to start, and set itself up.",
  "The driver doesn't wait for that. It rings the doorbell right after loading. Usually the firmware is just quick enough. Today it isn't, and the ring is **lost**.",
  "So the firmware sends a message when it's done: **ready**. Only then does the driver ring for the first job.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".load", ON, ">0.2");
  tl.addLabel("s1").to(".check", ON, ">0.2").to(".start", ON, ">0.3");
  tl.addLabel("s2").to(".early", ON, ">0.2").to(".lost", ON);
  tl.addLabel("s3").to(".early, .lost", OFF).to(".ready", ON).to(".ring", ON, ">0.3").to(".works", ON);
};

/** Lesson film: firmware that's loaded still has to be checked and started before it can hear the doorbell. */
export function NotReady({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 146" label="Two rows, for the driver and the firmware. Time runs to the right.">
      <Rows names={["Driver", "Firmware"]} />
      <Piece row={0} x={88} w={50} name="load">
        loads
      </Piece>
      <Piece row={1} x={140} w={58} name="check" tone="fill-accent-soft" text="fill-text">
        checked
      </Piece>
      <Piece row={1} x={200} w={50} name="start" tone="fill-accent-soft" text="fill-text">
        starts
      </Piece>
      <Piece row={0} x={142} w={44} name="early" tone="fill-danger">
        rings
      </Piece>
      <Txt x={198} y={34} bold name="lost fill-danger opacity-0">
        nobody hears it
      </Txt>
      <Piece row={1} x={252} w={74} name="ready">
        ready
      </Piece>
      <Piece row={0} x={262} w={64} name="ring">
        rings
      </Piece>
      <Txt x={326} y={130} bold size={14} name="works fill-accent opacity-0 [text-anchor:end]">
        The job runs
      </Txt>
    </Film>
  );
}
