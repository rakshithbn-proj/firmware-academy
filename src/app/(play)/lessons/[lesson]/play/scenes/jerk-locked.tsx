import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The motor has the highest priority now, and it **still jerks** when the display is drawn. How can that be?",
  "Between two steps, the motor task **sleeps**: it leaves the processor to others. Every millisecond, a clock in the chip wakes it.",
  "The clock does that with an **interrupt**: a signal that makes the processor stop what it's doing and look.",
  "The display's code **switches interrupts off** while it sends its 3 ms of pixels, so that nobody disturbs it. Now the clock isn't heard, and nobody wakes the motor.",
  "The way out: the chip's **DMA** sends the pixels by itself, and the display task sleeps meanwhile. Interrupts stay on, and the motor gets every step.",
];
const X = (ms: number) => 78 + ms * 58;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".step0", ON, ">0.2").to(".draws", ON, ">0.2").to(".gap", ON, ">0.2");
  tl.addLabel("s1").to(".draws, .gap", OFF).to(".tick", { ...ON, stagger: 0.25 }).to(".step", { ...ON, stagger: 0.25 }, "<0.1");
  tl.addLabel("s2").to(".signal", { ...ON, stagger: 0.15 });
  tl.addLabel("s3").to(".step, .tick, .signal", OFF).to(".off", ON).to(".unheard", { ...ON, stagger: 0.2 }).to(".gap", ON);
  tl.addLabel("s4").to(".off, .gap, .unheard", OFF).to(".dma", ON).to(".tick", ON).to(".step", { ...ON, stagger: 0.2 }).to(".fine", ON);
};

/** Lesson film: with interrupts off, nobody wakes the task with the highest priority. */
export function InterruptsOff({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 184" label="Three rows, for the clock, the motor and the display. Time runs to the right.">
      <Rows names={["Clock", "Motor", "Display"]} />
      <Piece row={1} x={X(0) + 4} w={12} name="step0" />
      <Piece row={2} x={X(0) + 18} w={3 * 58} name="draws" tone="fill-text">
        draws, 3 ms
      </Piece>
      <Piece row={1} x={X(1)} w={3 * 58 - 38} name="gap" tone="fill-danger">
        no steps
      </Piece>
      {[1, 2, 3, 4].map((ms) => (
        <g key={ms}>
          <Piece row={0} x={X(ms) - 6} w={10} name="tick" />
          <Piece row={0} x={X(ms) - 6} w={10} name={ms < 4 ? "unheard" : "tick"} tone={ms < 4 ? "fill-danger" : "fill-accent"} />
          <Piece row={1} x={X(ms) + 6} w={12} name="step" />
        </g>
      ))}
      {[1, 2, 3, 4].map((ms) => (
        <path key={ms} d={`M${X(ms) - 1} 46 l12 16`} strokeWidth="3" className="signal stroke-accent opacity-0" />
      ))}
      <Piece row={2} x={X(0) + 18} w={3 * 58} name="off" tone="fill-danger">
        interrupts off
      </Piece>
      <Piece row={2} x={X(0) + 18} w={3 * 58} name="dma" tone="fill-accent-soft" text="fill-text">
        sleeps, DMA sends
      </Piece>
      <Txt x={326} y={174} bold name="fine fill-accent opacity-0 [text-anchor:end]">
        Every step in time
      </Txt>
    </Film>
  );
}
