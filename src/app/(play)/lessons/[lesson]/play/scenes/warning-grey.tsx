import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The mistake is repaired. Above it are two more lines: with a broken height sensor, there's no warning. A tool shows **which lines have run**. The grey one never has.",
  "Quickly, somebody writes a test that runs this line. Now everything is green, **100 %**. Done?",
  "What did that test expect? Nobody knows, because no sentence says what should happen with a broken sensor. The green **hides the question**.",
  "So ask first: is there a requirement for this line? If so, a **test** is missing. If not, the **requirement** is missing, or the line has no business there.",
];
const LINES = ["if (height_sensor_broken)", "    return;", "if ((low && sinking) || stall)", "    warn();"];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".line", { ...ON, stagger: 0.15 }).to(".run", { ...ON, stagger: 0.15 }).to(".grey", ON);
  tl.addLabel("s1").to(".grey", OFF).to(".forced", ON).to(".full", ON);
  tl.addLabel("s2").to(".full", OFF).to(".what", ON);
  tl.addLabel("s3").to(".forced, .what", OFF).to(".grey", ON).to(".ask", ON);
};

/** Lesson film: a line that no test has run is a question, not a gap to fill. */
export function GreyLine({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 170" label="Four lines of code. A mark shows which of them have run.">
      {LINES.map((_, i) => (i === 1 ? null : <rect key={i} x="10" y={12 + i * 30} width="320" height="26" rx="5" className="run fill-accent-soft opacity-0" />))}
      <rect x="10" y="42" width="320" height="26" rx="5" strokeWidth="2" strokeDasharray="5 4" className="grey fill-surface-2 stroke-muted opacity-0" />
      <rect x="10" y="42" width="320" height="26" rx="5" className="forced fill-accent-soft opacity-0" />
      {LINES.map((l, i) => (
        <text key={l} x="20" y={30 + i * 30} fontSize="13" xmlSpace="preserve" className="line fill-text font-mono opacity-0">
          {l}
        </text>
      ))}
      <Txt x={326} y={158} bold name="full fill-accent opacity-0 [text-anchor:end]">
        100 % has run
      </Txt>
      <Txt x={326} y={158} bold name="what fill-danger opacity-0 [text-anchor:end]">
        But what should it do?
      </Txt>
      <Txt x={326} y={158} bold name="ask fill-accent opacity-0 [text-anchor:end]">
        Which sentence does it belong to?
      </Txt>
    </Film>
  );
}
