import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "That was easy because your test fails **every time**. What if you couldn't choose when the answer comes? You'd just let the pump run for a minute. Say the bad version resets in **1 run out of 20**.",
  "Here are 20 runs of a bad version. You test it once. Most likely you get one of the 19 that pass. The test says **good**, and it's wrong.",
  "So you run it 20 times. Even then, about 1 time out of 3 you get this: **all 20 pass**. Chance doesn't share things out evenly.",
  "With **100 runs**, a bad version gets through less than 1 time out of 100. Now a pass means something.",
];

const ROWS = ["1 run", "20 runs", "100 runs"];
const SLIPS = ["95 %", "36 %", "0.6 %"];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  tl.addLabel("s0").to(".runs", on);
  tl.addLabel("s1").to(".pick", on).to(".pick", { x: 56, duration: 0.8 }, ">0.2").to(".row0", on, ">0.2");
  tl.addLabel("s2").to(".red, .pick", { opacity: 0, duration: 0.4 }, ">0.2").to(".row1", on, ">0.3");
  tl.addLabel("s3").to(".row2", on);
};

/** Lesson film: how often a bad version passes, for one, 20 and 100 runs of a test that fails 1 time in 20. */
export function PassedByLuck({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 212" label="Twenty runs of a bad version, one of them red, and below it how often all runs pass.">
      <g className="runs opacity-0">
        {Array.from({ length: 20 }, (_, i) => (
          <circle key={i} cx={36 + (i % 10) * 28} cy={26 + Math.floor(i / 10) * 30} r="10" className="fill-accent-soft" />
        ))}
        <g className="red">
          <circle cx="120" cy="56" r="10" className="fill-danger" />
          <Txt x={120} y={61} mid bold name="fill-bg" size={14}>
            ✕
          </Txt>
        </g>
      </g>
      <circle cx="36" cy="26" r="13" fill="none" strokeWidth="3" className="pick stroke-text opacity-0" />
      <Txt x={20} y={102} name="fill-muted">
        You run a bad version
      </Txt>
      <Txt x={320} y={102} name="fill-muted [text-anchor:end]">
        it passes anyway
      </Txt>
      {ROWS.map((row, i) => (
        <g key={row} className={`row${i} opacity-0`}>
          <rect x="12" y={112 + i * 32} width="316" height="27" rx="6" className="fill-surface-2" />
          <Txt x={22} y={130 + i * 32} bold size={14}>
            {row}
          </Txt>
          <Txt x={318} y={130 + i * 32} bold size={14} name={`${i === 2 ? "fill-accent" : "fill-danger"} [text-anchor:end]`}>
            {SLIPS[i]}
          </Txt>
        </g>
      ))}
    </Film>
  );
}
