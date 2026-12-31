import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The driver sends a command to the chip. At the same time it sets an alarm, 500 ms from now: `mod_timer()`. Such an alarm is called a **timer**.",
  "Nearly always, the answer is there after a few ms. Then the driver switches the alarm off: `timer_delete()`. Nothing else happens.",
  "But this time, **no answer** comes. After 500 ms the timer runs out, and the kernel calls your function, the callback.",
  "It should reset the chip. The way there is a **slow bus**, a line that needs about 3 ms for that. Sounds easy.",
];
const X = (ms: number) => 96 + ms * 0.36;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".scale", ON).to(".cmd", ON).to(".alarm", ON);
  tl.addLabel("s1").to(".answer", ON).to(".alarm", { opacity: 0.25 }).to(".fine", ON);
  tl.addLabel("s2").to(".answer, .fine", OFF).to(".alarm", ON).to(".rings", ON);
  tl.addLabel("s3").to(".reset", ON);
};

/** Lesson film: an alarm that's nearly always switched off again, and once goes off. */
export function AlarmFor500({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 158" label="Two rows over 600 milliseconds: the driver, and the timer that runs out after 500.">
      <Rows names={["Driver", "Timer"]} />
      <g className="scale opacity-0">
        {[0, 500].map((ms) => (
          <Txt key={ms} x={X(ms)} y={122} size={12} mid name="fill-muted">
            {`${ms} ms`}
          </Txt>
        ))}
      </g>
      <Piece row={0} x={X(0) - 8} w={16} name="cmd" />
      <Piece row={0} x={X(0) + 14} w={74} name="answer" tone="fill-accent-soft" text="fill-text">
        answer
      </Piece>
      <Piece row={1} x={X(0)} w={X(500) - X(0)} name="alarm" tone="fill-accent-soft" text="fill-text">
        waits 500 ms
      </Piece>
      <Piece row={1} x={X(500)} w={48} name="rings" tone="fill-danger">
        rings
      </Piece>
      <Txt x={326} y={148} bold name="fine fill-accent opacity-0 [text-anchor:end]">
        Alarm off, all fine
      </Txt>
      <Txt x={326} y={148} bold name="reset fill-danger opacity-0 [text-anchor:end]">
        Now reset the chip
      </Txt>
    </Film>
  );
}
