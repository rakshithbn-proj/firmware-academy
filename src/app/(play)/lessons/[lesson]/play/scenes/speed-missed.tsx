import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Here's the end of one frame and the start of the next. As always, flight control writes the airspeed at the end of each window: at **28 ms**, and then again at 47.",
  "Since the update, flight control has more to do. Sometimes its window ends **before it has written**. The system takes the processor away, as it should.",
  "Navigation starts in time, at 48 ms, and reads the port. The newest value is the one from 28 ms. It's **20 ms old**, and the limit is 15.",
  "The value is marked **invalid**. Navigation doesn't use it and switches to its backup. That's exactly right: navigation shows the fault, but **doesn't have** it.",
];
const X = (ms: number) => 80 + (ms - 20) * 6.4;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".flight", { ...ON, stagger: 0.3 }).to(".w28", ON).to(".w47", ON, ">0.2");
  tl.addLabel("s1").to(".w47, .second", OFF).to(".longer", ON).to(".missing", ON, ">0.2");
  tl.addLabel("s2").to(".nav", ON).to(".age", ON, ">0.2");
  tl.addLabel("s3").to(".nav", OFF).to(".backup", ON).to(".invalid", ON);
};

/** Lesson film: one missed write, and the next reader gets a number that's too old. */
export function OneWriteMissed({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Three rows, for flight control, the port and navigation. Time runs from 20 to 58 milliseconds.">
      <Rows names={["Flight", "Port", "Nav"]} />
      {[20, 28, 40, 48, 58].map((ms) => (
        <Txt key={ms} x={X(ms)} y={170} size={12} mid name="fill-muted">
          {ms}
        </Txt>
      ))}
      <Piece row={0} x={X(20)} w={50} name="flight" />
      <Piece row={0} x={X(40)} w={50} name="flight second" />
      <Piece row={0} x={X(40)} w={50} name="longer" tone="fill-danger" />
      <Piece row={1} x={X(28) - 8} w={12} name="w28" />
      <Piece row={1} x={X(47) - 8} w={12} name="w47" />
      <Piece row={1} x={X(40)} w={50} name="missing" tone="fill-danger">
        none
      </Piece>
      <path d={`M${X(28) + 6} 77 H${X(40) - 3}`} strokeWidth="2.5" strokeDasharray="4 3" className="age stroke-text opacity-0" />
      <Piece row={2} x={X(48)} w={62} name="nav" tone="fill-text">
        reads
      </Piece>
      <Piece row={2} x={X(48)} w={62} name="backup" tone="fill-danger">
        backup
      </Piece>
      <Txt x={18} y={194} bold name="age opacity-0">
        48 - 28 = 20 ms old
      </Txt>
      <Txt x={326} y={194} bold name="invalid fill-danger opacity-0 [text-anchor:end]">
        Limit 15: invalid
      </Txt>
    </Film>
  );
}
