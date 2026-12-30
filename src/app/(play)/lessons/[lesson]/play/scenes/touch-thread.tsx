import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "So give the slow work to somebody who may sleep. Your driver gets a **thread**: like a small program inside the kernel. Most of the time it sleeps.",
  "A finger touches the glass. The handler does one thing: it **wakes the thread**. Then it returns. That takes a millionth of a second or two.",
  "Now the thread runs. It asks for the place over I²C, and **sleeps** while the bus works. It may do that. The browser runs in the meantime.",
  "The bus is done, the thread is woken, and it has the finger's place. Nobody had to wait for the slow bus.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".b1, .t0", ON);
  tl.addLabel("s1").to(".h1", ON, ">0.3").to(".t1", ON, ">0.3");
  tl.addLabel("s2").to(".t-sleep", ON, ">0.2").to(".b2", ON, ">0.1");
  tl.addLabel("s3").to(".t2", ON).to(".done", ON);
};

/** Lesson film: a short handler wakes a thread, and the thread does the slow reading. */
export function SplitInTwo({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 190" label="Three rows, for the browser, your handler and your thread. Time runs to the right.">
      <Rows names={["Browser", "Handler", "Thread"]} />
      <Piece row={0} x={84} w={40} name="b1">
        runs
      </Piece>
      <Piece row={2} x={84} w={52} name="t0" tone="fill-accent-soft" text="fill-text">
        sleeps
      </Piece>
      <Piece row={1} x={126} w={12} name="h1" />
      <Txt x={146} y={82} name="h1 opacity-0" bold>
        wakes the thread
      </Txt>
      <Piece row={2} x={138} w={44} name="t1">
        asks
      </Piece>
      <Piece row={2} x={184} w={88} name="t-sleep" tone="fill-accent-soft" text="fill-text">
        sleeps
      </Piece>
      <Piece row={0} x={184} w={88} name="b2">
        runs
      </Piece>
      <Piece row={2} x={274} w={50} name="t2">
        reads
      </Piece>
      <Txt x={326} y={176} bold name="done fill-accent opacity-0 [text-anchor:end]" size={14}>
        The place is here
      </Txt>
    </Film>
  );
}
