import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "The wheel turns by itself, on the motorway. First question: **how bad** is that? People can die. That's a 3, the highest.",
  "**How often** is the car in that situation? Most people drive on fast roads all the time. That's a 4, again the highest.",
  "Can the driver still **save** it? Hardly anyone can hold the wheel against a strong motor. The harder it is, the higher the number: 3.",
  "Together that's 10, and 10 means **D**: the most care. 9 is C, 8 is B, 7 is A. Below that it's **QM**, and normal good work is enough.",
];
const ROWS = [
  { name: "How bad?", max: 3 },
  { name: "How often?", max: 4 },
  { name: "How hard to save?", max: 3 },
];

const build: Build = (tl) => {
  ROWS.forEach((_, i) => tl.addLabel(`s${i}`).to(`.q${i}`, ON).to(`.dot${i}`, { ...ON, stagger: 0.15 }));
  tl.addLabel("s3").to(".sum", ON).to(".letter", ON, ">0.2");
};

/** Lesson film: three questions give a number, and the number gives a letter. */
export function ThreeQuestions({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="Three questions with their points, and below them the sum and the letter.">
      {ROWS.map(({ name, max }, i) => (
        <g key={name}>
          <g className={`q${i} opacity-0`}>
            <Txt x={16} y={34 + i * 40} bold size={14}>
              {name}
            </Txt>
            <Txt x={324} y={34 + i * 40} bold size={14} name="[text-anchor:end]">
              {String(max)}
            </Txt>
          </g>
          {Array.from({ length: max }, (_, k) => (
            <rect key={k} x={168 + k * 32} y={18 + i * 40} width="26" height="22" rx="5" className={`dot${i} fill-accent opacity-0`} />
          ))}
        </g>
      ))}
      <g className="sum opacity-0">
        <path d="M16 134 H324" strokeWidth="2" className="stroke-muted" />
        <Txt x={16} y={168} bold size={16}>
          3 + 4 + 3 = 10
        </Txt>
      </g>
      <g className="letter opacity-0">
        <rect x="256" y="144" width="68" height="40" rx="8" className="fill-danger" />
        <Txt x={290} y={171} mid bold size={20} name="fill-bg">
          D
        </Txt>
      </g>
    </Film>
  );
}
