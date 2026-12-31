import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "The interviewer has a sheet of paper with three questions. What was **at risk**? What did **this person** do? What came of it?",
  "\"We had a tight schedule and lots of problems.\" Everybody has that. There's nothing to write down.",
  "\"We all worked hard.\" Who is \"we\"? What did this one person do? Again nothing.",
  "\"In the end the customer was happy.\" How can you tell? The sheet stays **empty**. The story was a good one. It just wasn't told.",
];
const ASKS = ["At risk?", "What did they do?", "What came of it?"];
const SAID = ["a tight schedule", "we worked hard", "customer happy"];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".sheet", ON).to(".ask", { ...ON, stagger: 0.2 });
  SAID.forEach((_, i) => tl.addLabel(`s${i + 1}`).to(`.said${i}`, ON).to(`.none${i}`, ON, ">0.3"));
};

/** Lesson film: three vague sentences, and nothing on the interviewer's sheet. */
export function EmptySheet({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="A sheet with three questions. Next to each, what was said, and that nothing can be written down.">
      <rect x="8" y="8" width="324" height="180" rx="10" strokeWidth="2" className="sheet fill-surface-2 stroke-muted opacity-0" />
      {ASKS.map((a, i) => (
        <g key={a}>
          <Txt x={22} y={36 + i * 58} bold name="ask opacity-0">
            {a}
          </Txt>
          <Txt x={22} y={58 + i * 58} name={`said${i} fill-muted opacity-0`}>
            {`"${SAID[i]}"`}
          </Txt>
          <Txt x={318} y={58 + i * 58} bold name={`none${i} fill-danger opacity-0 [text-anchor:end]`}>
            nothing
          </Txt>
        </g>
      ))}
    </Film>
  );
}
