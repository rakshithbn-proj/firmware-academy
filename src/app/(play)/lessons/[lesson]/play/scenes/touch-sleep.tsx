import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The browser runs, and has to wait for the disk. So it **sleeps**. Linux lets the player run in the meantime, and the browser goes on later. Every program may do that.",
  "Now a finger touches the glass. Linux stops the browser in the middle, and calls your **handler**. It isn't a program of its own. It just borrows the processor.",
  "The handler has to wait for the slow bus, and wants to sleep. But Linux can only put **programs** to sleep and wake them again. The handler isn't one, so there'd be nothing to wake.",
  "So the rule is: a handler must **never sleep**. When yours tries, the kernel writes **BUG** into its log, and from there on nothing is safe.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".b1", ON, ">0.2").to(".b-sleep", ON, ">0.3").to(".p1", ON, ">0.1").to(".b2", ON, ">0.3");
  tl.addLabel("s1").to(".b1, .b-sleep, .p1, .b2", OFF).to(".c1", ON).to(".h1", ON, ">0.4");
  tl.addLabel("s2").to(".h-sleep", ON).to(".wake", ON, ">0.3");
  tl.addLabel("s3").to(".wake", OFF).to(".bug", ON);
};

/** Lesson film: a program sleeps and is woken, a handler can't be. */
export function WhoMaySleep({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 190" label="Three rows, for the browser, the player and your handler. Time runs to the right.">
      <Rows names={["Browser", "Player", "Handler"]} />
      <Piece row={0} x={84} w={64} name="b1">
        runs
      </Piece>
      <Piece row={0} x={150} w={108} name="b-sleep" tone="fill-accent-soft" text="fill-text">
        sleeps
      </Piece>
      <Piece row={1} x={150} w={108} name="p1">
        runs
      </Piece>
      <Piece row={0} x={260} w={64} name="b2">
        goes on
      </Piece>
      <Piece row={0} x={84} w={86} name="c1">
        runs
      </Piece>
      <Piece row={2} x={172} w={60} name="h1">
        runs
      </Piece>
      <Piece row={2} x={234} w={90} name="h-sleep" tone="fill-danger">
        sleeps?
      </Piece>
      <Txt x={326} y={176} bold name="wake fill-danger opacity-0 [text-anchor:end]" size={14}>
        Nobody can wake it
      </Txt>
      <Txt x={326} y={176} bold name="bug fill-danger opacity-0 [text-anchor:end]" size={14}>
        BUG: scheduling while atomic
      </Txt>
    </Film>
  );
}
