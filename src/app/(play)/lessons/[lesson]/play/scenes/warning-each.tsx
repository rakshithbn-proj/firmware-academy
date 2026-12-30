import { EACH, wanted } from "@/lib/play/warning-model";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Here are four tests for the right code: low **and** sinking, **or** a stall. They're chosen with care.",
  "Compare 1 and 2. Only **low** changes, and the answer changes with it. So low really counts.",
  "Compare 1 and 3. Only **sinking** changes, and so does the answer.",
  "Compare 3 and 4. Only **stall** changes, and so does the answer.",
  "So each condition has decided once, **by itself**. This is called **MC/DC**, and it's required for level A. Three conditions need four tests.",
];
const COLS = [64, 134, 206, 288];
const Y = (test: number) => 62 + test * 34;
const PAIRS = [
  { a: 0, b: 1, col: 0 },
  { a: 0, b: 2, col: 1 },
  { a: 2, b: 3, col: 2 },
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".row", { ...ON, stagger: 0.2 });
  PAIRS.forEach((_, i) => {
    tl.addLabel(`s${i + 1}`);
    if (i) tl.to(`.pair${i - 1}`, OFF);
    tl.to(`.pair${i}`, ON);
  });
  tl.addLabel("s4").to(".pair2", OFF).to(".name", ON);
};

/** Lesson film: four tests, and three pairs in which only one condition changes. */
export function EachByItself({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 214" label="A table of four tests with the values of low, sinking and stall, and whether it should warn.">
      {["low", "sinking", "stall", "warns"].map((h, i) => (
        <Txt key={h} x={COLS[i]} y={28} mid bold>
          {h}
        </Txt>
      ))}
      <path d="M12 38 H328" strokeWidth="2" className="stroke-muted" />
      {PAIRS.map(({ a, b, col }, i) => (
        <g key={col} className={`pair${i} opacity-0`}>
          {[a, b].map((t) => (
            <g key={t}>
              <rect x={COLS[col] - 30} y={Y(t) - 20} width="60" height="28" rx="7" strokeWidth="2" className="fill-accent-soft stroke-accent" />
              <rect x={COLS[3] - 30} y={Y(t) - 20} width="60" height="28" rx="7" strokeWidth="2" className="fill-accent-soft stroke-accent" />
            </g>
          ))}
        </g>
      ))}
      {EACH.map((t, i) => (
        <g key={i} className="row opacity-0">
          <Txt x={12} y={Y(i)} bold name="fill-muted">
            {String(i + 1)}
          </Txt>
          {[t.low, t.sinking, t.stall, wanted(t)].map((v, k) => (
            <Txt key={k} x={COLS[k]} y={Y(i)} mid bold={v}>
              {v ? "yes" : "no"}
            </Txt>
          ))}
        </g>
      ))}
      <Txt x={326} y={202} bold name="name fill-accent opacity-0 [text-anchor:end]">
        MC/DC: each one by itself
      </Txt>
    </Film>
  );
}
