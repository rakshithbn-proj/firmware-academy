import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "First you **ask**, and then you **calculate**. That's ten minutes, and not one box is drawn yet.",
  "Then you **draw** the blocks, and follow **one value** through all of them.",
  "Then you go **deep** in one part. The interviewer chooses it, or you take the riskiest one.",
  "The last minutes are for what can **go wrong**, and for a short summary. The candidate from the beginning never got there.",
];
const PARTS = [
  { name: "Ask", at: 0, min: 6 },
  { name: "Calculate", at: 6, min: 4 },
  { name: "Draw the blocks", at: 10, min: 12 },
  { name: "Follow one value", at: 22, min: 9 },
  { name: "One part, deep", at: 31, min: 7 },
  { name: "What goes wrong", at: 38, min: 7 },
];
const X = (min: number) => 134 + min * 4.3;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".p0, .p1", { ...ON, stagger: 0.3 });
  tl.addLabel("s1").to(".p2, .p3", { ...ON, stagger: 0.3 });
  tl.addLabel("s2").to(".p4", ON);
  tl.addLabel("s3").to(".p5", ON);
};

/** Lesson film: how the 45 minutes of a design round are shared out. */
export function FortyFiveMinutes({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Six parts of the interview from top to bottom, each with a bar for its minutes, from 0 to 45.">
      {PARTS.map(({ name, at, min }, i) => (
        <g key={name}>
          <rect x="8" y={8 + i * 29} width="324" height="25" rx="6" className="fill-surface-2" />
          <g className={`p${i} opacity-0`}>
            <Txt x={16} y={25 + i * 29} bold size={12}>
              {name}
            </Txt>
            <rect x={X(at)} y={11 + i * 29} width={min * 4.3} height="19" rx="4" className={i === 5 ? "fill-danger" : "fill-accent"} />
            <Txt x={X(at + min / 2)} y={25 + i * 29} mid bold size={12} name="fill-bg">
              {String(min)}
            </Txt>
          </g>
        </g>
      ))}
      {[0, 15, 30, 45].map((m) => (
        <Txt key={m} x={X(m)} y={200} size={12} mid name="fill-muted">
          {m}
        </Txt>
      ))}
    </Film>
  );
}
