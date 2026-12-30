import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "After each step, the motor task sleeps for 1 ms. The scheduler counts time in **ticks**, 1000 a second. So 1 ms is 1 tick, and in between the display can draw.",
  "To save battery, somebody lowers that to **100 ticks a second**. Now the motor task runs without a pause, and the display is **frozen**, for ever.",
  "One tick is 10 ms now. How many ticks is 1 ms? 0.1, and the scheduler only counts whole ticks: it **rounds down to 0**.",
  "Sleep for 0 ticks means: don't sleep. The motor task goes round and round, and it has the highest priority. The display **never gets a turn**.",
];
const X = (ms: number) => 78 + ms * 58;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".thousand", ON).to(".step", { ...ON, stagger: 0.2 }).to(".draws", { ...ON, stagger: 0.2 });
  tl.addLabel("s1").to(".thousand, .draws, .step", OFF).to(".hundred", ON).to(".always", ON).to(".frozen", ON, ">0.2");
  tl.addLabel("s2").to(".sum", ON, ">0.2");
  tl.addLabel("s3").to(".none", ON, ">0.2");
};

/** Lesson film: at 100 ticks a second, a sleep of 1 ms is no sleep at all. */
export function TicksRoundDown({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 182" label="Two rows, for the motor and the display, and below them the number of ticks.">
      <Rows names={["Motor", "Display"]} />
      {[0, 1, 2, 3].map((ms) => (
        <g key={ms}>
          <Piece row={0} x={X(ms)} w={12} name="step" />
          <Piece row={1} x={X(ms) + 14} w={42} name="draws" tone="fill-text">
            draws
          </Piece>
        </g>
      ))}
      <Piece row={0} x={X(0)} w={240} name="always">
        steps without a pause
      </Piece>
      <Piece row={1} x={X(0)} w={240} name="frozen" tone="fill-danger">
        frozen
      </Piece>
      <Txt x={18} y={126} bold name="thousand opacity-0">
        1000 ticks a second: 1 ms = 1 tick
      </Txt>
      <Txt x={18} y={126} bold name="hundred opacity-0">
        100 ticks a second: 1 tick = 10 ms
      </Txt>
      <Txt x={18} y={148} bold name="sum fill-danger opacity-0">
        1 ms = 0.1 tick, rounded down: 0
      </Txt>
      <Txt x={18} y={168} bold name="none fill-danger opacity-0">
        Sleep 0 ticks = no sleep
      </Txt>
    </Film>
  );
}
