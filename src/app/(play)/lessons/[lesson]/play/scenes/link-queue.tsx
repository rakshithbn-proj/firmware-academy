import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "If the messages came evenly, one every 2 ms, nobody would ever wait. The link would be half full, with a small gap after each one.",
  "But they come when they like. Here one comes, then none for a while, and then **three at once**.",
  "The link can only send one at a time. The second waits for 1 ms, the third for 2. Before, the link had **nothing to do**. It can't make up for that time.",
  "The fuller the link, the fewer gaps there are to **catch up** in. So the queue gets longer, long before the link is full.",
];
const X = (ms: number) => 84 + ms * 24;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".even", { ...ON, stagger: 0.15 });
  tl.addLabel("s1").to(".even", OFF).to(".come", { ...ON, stagger: 0.25 });
  tl.addLabel("s2").to(".send", { ...ON, stagger: 0.3 }).to(".idle", ON).to(".wait", ON);
  tl.addLabel("s3");
};

/** Lesson film: evenly spaced messages never wait, bunched ones do. */
export function WhyAQueue({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 158" label="Two rows over 10 milliseconds: when messages come, and when the link sends them.">
      <Rows names={["Come", "Sent"]} />
      {[0, 2, 4, 6, 8, 10].map((ms) => (
        <Txt key={ms} x={X(ms)} y={122} size={12} mid name="fill-muted">
          {ms}
        </Txt>
      ))}
      {[0, 2, 4, 6, 8].map((ms) => (
        <g key={ms}>
          <circle cx={X(ms) + 10} cy="29" r="8" className="even fill-accent opacity-0" />
          <Piece row={1} x={X(ms)} w={22} name="even" />
        </g>
      ))}
      <circle cx={X(1) + 10} cy="29" r="8" className="come fill-accent opacity-0" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={X(6) + 10 + i * 19} cy="29" r="8" className={`come opacity-0 ${i ? "fill-danger" : "fill-accent"}`} />
      ))}
      <Piece row={1} x={X(1)} w={22} name="send" />
      <Piece row={1} x={X(6)} w={22} name="send" />
      <Piece row={1} x={X(7)} w={22} name="send" tone="fill-danger" />
      <Piece row={1} x={X(8)} w={22} name="send" tone="fill-danger" />
      <Piece row={1} x={X(2)} w={94} name="idle" tone="fill-accent-soft" text="fill-text">
        nothing to do
      </Piece>
      <Txt x={326} y={148} bold name="wait fill-danger opacity-0 [text-anchor:end]">
        Two have to wait
      </Txt>
    </Film>
  );
}
