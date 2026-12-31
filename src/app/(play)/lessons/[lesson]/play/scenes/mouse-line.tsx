import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "There's one queue for everybody. The AI program has added a job that takes **250 ms**, and the GPU is working on it.",
  "The mouse moves. So the system adds a small job: draw the screen again, **1 ms**. It goes to the end of the queue.",
  "The GPU takes one job after the other. So the small one waits until the big one is done, up to 250 ms. That's **four pictures a second**.",
];

const build: Build = (tl) => {
  tl.set(".ai", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".ai", { opacity: 1, scaleX: 1, duration: 0.8 }, ">0.2");
  tl.addLabel("s1").to(".asks", ON, ">0.2");
  tl.addLabel("s2").to(".waits", ON, ">0.2").to(".draw", ON, ">0.3").to(".late", ON);
};

/** Lesson film: a small job stands behind a big one in the only queue. */
export function OneQueue({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 146" label="Two rows, for the screen and the GPU. Time runs to the right.">
      <Rows names={["Screen", "GPU"]} />
      <Piece row={1} x={74} w={204} name="ai" tone="fill-text">
        AI job, 250 ms
      </Piece>
      <Piece row={0} x={104} w={40} name="asks">
        new
      </Piece>
      <Piece row={0} x={146} w={132} name="waits" tone="fill-danger">
        waits
      </Piece>
      <Piece row={1} x={280} w={46} name="draw">
        draw
      </Piece>
      <Txt x={326} y={130} bold size={14} name="late fill-danger opacity-0 [text-anchor:end]">
        Far too late
      </Txt>
    </Film>
  );
}
