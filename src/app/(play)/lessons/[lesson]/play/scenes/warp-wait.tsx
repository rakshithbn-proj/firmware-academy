import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Warps run on a **core**, and a GPU has many cores. Warp A calculates a little, then needs a number from memory. That takes hundreds of **clocks**, the GPU's ticks. A has to wait.",
  "If A were alone, the core would do nothing. So a core holds **many warps**, and changes to another one at once. B runs while A waits, and then C.",
  "By then A's number has arrived, and A goes on. The core was **busy all the time**, although every warp had to wait.",
  "Some kernels calculate a lot and hardly read memory. There, **two warps** already keep the core busy. More of them wouldn't make it faster.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".a1", ON, ">0.2").to(".wait-a", ON, ">0.2").to(".idle", ON, ">0.2");
  tl.addLabel("s1").to(".idle", { opacity: 0, duration: 0.2 }).to(".b1", ON).to(".wait-b", ON, ">0.1").to(".c1", ON, ">0.1").to(".wait-c", ON, ">0.1");
  tl.addLabel("s2").to(".a2", ON, ">0.2").to(".b2", ON, ">0.2").to(".busy", ON, ">0.2");
  tl.addLabel("s3").to(".a1, .wait-a, .b1, .wait-b, .c1, .wait-c, .a2, .b2", OFF).to(".long", { ...ON, stagger: 0.3 });
};

/** Lesson film: three warps take turns, so waiting for memory doesn't stop the core. */
export function OneWaits({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Four rows, for warps A, B and C and for the core. Time runs to the right.">
      <Rows names={["Warp A", "Warp B", "Warp C", "Core"]} />
      <Piece row={0} x={84} w={44} name="a1">
        runs
      </Piece>
      <Piece row={0} x={130} w={92} name="wait-a" tone="fill-accent-soft" text="fill-text">
        waits
      </Piece>
      <Piece row={3} x={130} w={92} name="idle" tone="fill-danger">
        nothing
      </Piece>
      <Piece row={1} x={130} w={44} name="b1">
        runs
      </Piece>
      <Piece row={1} x={176} w={92} name="wait-b" tone="fill-accent-soft" text="fill-text">
        waits
      </Piece>
      <Piece row={2} x={176} w={46} name="c1">
        runs
      </Piece>
      <Piece row={2} x={224} w={100} name="wait-c" tone="fill-accent-soft" text="fill-text">
        waits
      </Piece>
      <Piece row={0} x={224} w={44} name="a2">
        runs
      </Piece>
      <Piece row={1} x={270} w={54} name="b2">
        runs
      </Piece>
      <Piece row={0} x={84} w={118} name="long">
        calculates
      </Piece>
      <Piece row={1} x={204} w={120} name="long">
        calculates
      </Piece>
      <Piece row={3} x={84} w={240} name="busy">
        always busy
      </Piece>
    </Film>
  );
}
