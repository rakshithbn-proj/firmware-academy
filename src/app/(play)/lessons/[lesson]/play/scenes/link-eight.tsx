import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "A year later. The new link is **ten times as fast**, 0.1 ms per message. And a new server answers each message with \"got it\". Until the answer is back, 20 ms pass.",
  "To be safe, the box sends at most **8 messages** without an answer. After 0.8 ms, all 8 are on the way.",
  "Then it has to wait. The link is free, but the box **may not send** until the answers come.",
  "8 messages every 20 ms are **400 a second**. The fast link is slower than the old one! It's not the link that decides now, but how many may be **on the way**.",
];
const X = (ms: number) => 96 + ms * 5;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".scale", ON);
  tl.addLabel("s1").to(".out0", ON);
  tl.addLabel("s2").to(".way0", ON).to(".waits", ON);
  tl.addLabel("s3").to(".out1", ON).to(".way1", ON).to(".out2", ON).to(".rate", ON);
};

/** Lesson film: a fast link that spends its time waiting for answers. */
export function EightAtATime({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 158" label="Two rows over 45 milliseconds: the link sends 8 messages, then waits for the answers.">
      <Rows names={["Link", "Answers"]} />
      <g className="scale opacity-0">
        {[0, 20, 40].map((ms) => (
          <Txt key={ms} x={X(ms) + 9} y={122} size={12} mid name="fill-muted">
            {ms}
          </Txt>
        ))}
      </g>
      {[0, 1, 2].map((i) => (
        <Piece key={i} row={0} x={X(i * 20)} w={18} name={`out${i}`}>
          8
        </Piece>
      ))}
      {[0, 1].map((i) => (
        <Piece key={i} row={1} x={X(i * 20)} w={96} name={`way${i}`} tone="fill-accent-soft" text="fill-text">
          20 ms
        </Piece>
      ))}
      <Txt x={X(0) + 60} y={34} mid bold name="waits fill-danger opacity-0">
        must wait
      </Txt>
      <Txt x={326} y={148} bold name="rate fill-danger opacity-0 [text-anchor:end]">
        8 per 20 ms = 400 a second
      </Txt>
    </Film>
  );
}
