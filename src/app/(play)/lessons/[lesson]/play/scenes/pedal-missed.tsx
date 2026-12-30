import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Take one stage, the calculation. It looks for a new value every **10 ms**, its period. Then it works for up to 4 ms.",
  "Lucky: the new value comes just **before** it looks. The result is there after 4 ms.",
  "Unlucky: the value comes just **after** it has looked. So it lies there until the next time, 10 ms. Then comes the work, 4. Together **14 ms**.",
  "No code is slow, and nobody did anything wrong. The value **just missed** its turn. That can happen at every stage.",
];
const X = (ms: number) => 104 + ms * 9;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".scale", ON).to(".look", { ...ON, stagger: 0.3 });
  tl.addLabel("s1").to(".lucky", ON).to(".done", ON, ">0.2");
  tl.addLabel("s2").to(".lucky, .done", OFF).to(".late", ON).to(".waits", ON, ">0.2").to(".then", ON, ">0.2").to(".sum", ON);
  tl.addLabel("s3");
};

/** Lesson film: a value that just misses a stage waits a whole period. */
export function JustMissed({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 158" label="Two rows, for the new value and the calculation. The calculation works at 0, 10 and 20 milliseconds.">
      <Rows names={["New value", "Calculation"]} />
      <g className="scale opacity-0">
        {[0, 10, 20].map((ms) => (
          <Txt key={ms} x={X(ms)} y={122} size={12} mid name="fill-muted">
            {ms}
          </Txt>
        ))}
      </g>
      {[0, 10, 20].map((ms) => (
        <Piece key={ms} row={1} x={X(ms)} w={36} name="look" tone="fill-muted">
          4
        </Piece>
      ))}
      <circle cx={X(9)} cy="29" r="8" className="lucky fill-accent opacity-0" />
      <Txt x={326} y={148} bold name="done fill-accent opacity-0 [text-anchor:end]">
        Lucky: 4 ms
      </Txt>
      <circle cx={X(0.9)} cy="29" r="8" className="late fill-danger opacity-0" />
      <Piece row={0} x={X(2.2)} w={X(10) - X(2.2)} name="waits" tone="fill-accent-soft" text="fill-text">
        waits 10
      </Piece>
      <Piece row={1} x={X(10)} w={36} name="then" tone="fill-danger">
        4
      </Piece>
      <Txt x={326} y={148} bold name="sum fill-danger opacity-0 [text-anchor:end]">
        Unlucky: 10 + 4 = 14 ms
      </Txt>
    </Film>
  );
}
