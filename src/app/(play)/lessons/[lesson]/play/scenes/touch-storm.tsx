import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The sensor has a wire to the processor, its **interrupt line**. At a touch it switches the line on. And it stays on until somebody has **read the place**.",
  "The handler wakes the thread and returns. But nobody has read the sensor yet, so the line is **still on**. Linux calls the handler again. And again.",
  "The handler comes back so fast that the thread **never gets a turn**. So nobody reads the sensor, and the line stays on. The tablet hangs.",
  "The way out: when the interrupt comes, Linux **closes the line** and doesn't listen to it. The thread gets its turn and reads the place. The sensor switches the line off.",
  "Only when the thread is done does Linux **listen again**. The line is quiet now, until the next touch. You ask for this with `IRQF_ONESHOT`.",
];

const HITS = [96, 124, 152, 180, 208, 236, 264, 292];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".line-on", ON, ">0.2");
  tl.addLabel("s1");
  HITS.slice(0, 3).forEach((_, i) => tl.to(`.hit${i}`, { opacity: 1, duration: 0.2 }, ">0.15"));
  tl.addLabel("s2");
  HITS.slice(3).forEach((_, i) => tl.to(`.hit${i + 3}`, { opacity: 1, duration: 0.12 }, ">0.05"));
  tl.to(".never", ON);
  tl.addLabel("s3").to(".hit, .never, .line-on", OFF).to(".line-short, .hit0", ON).to(".closed", ON, ">0.2").to(".thread", ON, ">0.2");
  tl.addLabel("s4").to(".listens", ON);
};

/** Lesson film: a line that stays on starts the handler for ever, until Linux keeps it closed for the thread. */
export function StillAsking({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 190" label="Three rows, for the sensor's line, your handler and your thread. Time runs to the right.">
      <Rows names={["Line", "Handler", "Thread"]} />
      <Piece row={0} x={90} w={234} name="line-on" tone="fill-danger">
        on
      </Piece>
      {HITS.map((x, i) => (
        <Piece key={x} row={1} x={x} w={14} name={`hit hit${i}`} />
      ))}
      <Txt x={206} y={130} mid bold name="never fill-danger opacity-0" size={14}>
        never gets a turn
      </Txt>
      <Piece row={0} x={90} w={110} name="line-short" tone="fill-danger">
        on
      </Piece>
      <Piece row={1} x={114} w={136} name="closed" tone="fill-surface" text="fill-text">
        Linux isn&apos;t listening
      </Piece>
      <Piece row={2} x={114} w={136} name="thread">
        reads the place
      </Piece>
      <Txt x={326} y={82} bold name="listens fill-accent opacity-0 [text-anchor:end]">
        listens
      </Txt>
    </Film>
  );
}
