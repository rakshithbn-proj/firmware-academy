import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Something goes wrong at 0, and the motor begins to pull. After **50 ms** the car is on its way into the next lane. Until then, the motor must be off.",
  "The firmware checks every 5 ms whether the motor does what it should. One bad check can be a disturbance, so it waits for **three in a row**. That's 15 ms.",
  "Then it needs 5 ms to react, and the switch needs 12 ms until the motor is really off. That's the **safe state**: you steer by hand.",
  "15 + 5 + 12 = **32 ms**. There are 18 ms left. Each of the three numbers is now a **requirement**, with a test.",
];
const X = (ms: number) => 80 + ms * 4.8;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".scale", ON).to(".limit", ON, ">0.2");
  tl.addLabel("s1").to(".bad", { ...ON, stagger: 0.35 });
  tl.addLabel("s2").to(".react", ON).to(".switch", ON, ">0.2");
  tl.addLabel("s3").to(".spare", ON).to(".sum", ON);
};

/** Lesson film: from a fault to the motor being off, inside 50 ms. */
export function FiftyMilliseconds({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Three rows, for the checks, the reaction and the switch. Time runs from 0 to 50 milliseconds.">
      <Rows names={["Checks", "React", "Switch"]} />
      <g className="scale opacity-0">
        {[0, 10, 20, 30, 40, 50].map((ms) => (
          <Txt key={ms} x={X(ms)} y={170} size={12} mid name="fill-muted">
            {ms}
          </Txt>
        ))}
      </g>
      <path d={`M${X(50)} 8 v148`} strokeWidth="3" strokeDasharray="5 4" className="limit stroke-danger opacity-0" />
      {[0, 1, 2].map((i) => (
        <Piece key={i} row={0} x={X(i * 5) + 1} w={22} name="bad" tone="fill-danger">
          {String(i + 1)}
        </Piece>
      ))}
      <Piece row={1} x={X(15) + 1} w={22} name="react">
        5
      </Piece>
      <Piece row={2} x={X(20) + 1} w={56} name="switch">
        12 ms
      </Piece>
      <Piece row={2} x={X(32) + 1} w={82} name="spare" tone="fill-accent-soft" text="fill-text">
        18 ms left
      </Piece>
      <Txt x={18} y={194} bold name="sum fill-accent opacity-0">
        Motor off after 32 of 50 ms
      </Txt>
    </Film>
  );
}
