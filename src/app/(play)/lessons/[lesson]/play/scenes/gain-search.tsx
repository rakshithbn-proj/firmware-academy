import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "`gain` is **4**. The program reads it again and again, to work out how much power the motor gets.",
  "One day the motor stops. You look with the debugger, and `gain` is **0**. No gain, no power.",
  "You search the whole program for lines that write `gain`. There's **one**. It runs when the drill is switched on, and it writes a 4.",
  "So something else writes to this **address**, and it doesn't use the name `gain`. Searching for the name will never find it. You have to watch the **address**.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").to(".turns", on, ">0.3");
  tl.addLabel("s1").to(".four", off, ">0.3").to(".zero", on).to(".turns", off).to(".stops", on);
  tl.addLabel("s2").to(".code", on);
  tl.addLabel("s3").to(".who", on, ">0.3").to(".edge", on);
};

/** Lesson film: gain turns into 0, and the only line that writes it writes a 4. */
export function NobodyWritesIt({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 190" label="The variable gain in memory, the motor, and the one line of code that writes gain.">
      <Txt x={20} y={28} name="fill-muted">
        0x20000110
      </Txt>
      <rect x="20" y="36" width="130" height="50" rx="8" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <rect x="20" y="36" width="130" height="50" rx="8" strokeWidth="3" fill="none" className="edge stroke-danger opacity-0" />
      <Txt x={32} y={67} bold size={15}>
        gain
      </Txt>
      <Txt x={122} y={68} mid mono bold size={20} name="four">
        4
      </Txt>
      <Txt x={122} y={68} mid mono bold size={20} name="zero fill-danger opacity-0">
        0
      </Txt>
      <path d="M156 61 h42 m-8 -6 l8 6 l-8 6" fill="none" strokeWidth="2" className="stroke-muted" />
      <rect x="204" y="36" width="116" height="50" rx="8" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={262} y={56} mid bold>
        Motor
      </Txt>
      <Txt x={262} y={76} mid name="turns fill-accent opacity-0" bold>
        turns
      </Txt>
      <Txt x={262} y={76} mid name="stops fill-danger opacity-0" bold>
        stands still
      </Txt>
      <g className="code opacity-0">
        <Txt x={20} y={120} name="fill-muted">
          Lines that write gain: 1
        </Txt>
        <rect x="20" y="130" width="130" height="40" rx="8" className="fill-surface-2" />
        <Txt x={32} y={155} mono size={14}>
          gain = 4;
        </Txt>
      </g>
      <Txt x={262} y={155} mid bold size={15} name="who fill-danger opacity-0">
        So who wrote 0?
      </Txt>
    </Film>
  );
}
