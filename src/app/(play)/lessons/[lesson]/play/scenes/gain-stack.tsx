import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "The length is checked now, and all is well for weeks. Then `gain` is wrong again. Look at its **other** neighbour: the **stack**. That's where functions keep their own variables while they run.",
  "Each call takes a piece of the stack, from the top **down**. When a function returns, its piece is free again. Here, three functions are open, and there's room left.",
  "On a bad day, two more are called. The fifth doesn't fit any more, and nothing stops it. Its piece lies on top of `gain`. This is a **stack overflow**.",
  "The fifth function sets its own variable to 7, and `gain` is 7. A watchpoint would name this line. But the line is **correct**. The stack was too small.",
];

const ROW = 27;
const y = (i: number) => 32 + i * ROW;

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const call = (n: number) => tl.to(`.call${n}`, on, ">0.25");
  tl.addLabel("s0").to(".stack", on, ">0.3");
  tl.addLabel("s1");
  [1, 2, 3].forEach(call);
  tl.to(".room", on);
  tl.addLabel("s2").to(".room", { opacity: 0, duration: 0.2 });
  [4, 5].forEach(call);
  tl.addLabel("s3").to(".four", { opacity: 0, duration: 0.3 }, ">0.3").to(".seven", on);
};

/** Lesson film: five open calls need more stack than there is, and the last one lies on gain. */
export function TheOtherSide({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="The stack, which grows down, with gain below it and buf below gain.">
      <g className="stack opacity-0">
        <Txt x={96} y={22} bold name="fill-muted">
          Stack
        </Txt>
        <rect x="96" y={y(0)} width="160" height={ROW * 4} strokeWidth="2" className="fill-surface-2 stroke-muted" />
        <path d={`M76 ${y(0) + 8} v80 m-6 -8 l6 8 l6 -8`} fill="none" strokeWidth="2" className="stroke-muted" />
        <Txt x={62} y={y(0) + 52} name="fill-muted [text-anchor:end]">
          grows
        </Txt>
      </g>
      <rect x="96" y={y(4)} width="160" height={ROW} strokeWidth="2" className="fill-surface stroke-accent" />
      <Txt x={84} y={y(4) + 18} bold name="[text-anchor:end]">
        gain
      </Txt>
      <rect x="96" y={y(5)} width="160" height={ROW} strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={84} y={y(5) + 18} bold name="[text-anchor:end]">
        buf
      </Txt>
      {[1, 2, 3, 4, 5].map((n) => (
        <g key={n} className={`call${n} opacity-0`}>
          <rect x="99" y={y(n - 1) + 3} width="154" height={ROW - 6} rx="4" className={n === 5 ? "fill-danger" : "fill-accent-soft"} />
          <Txt x={108} y={y(n - 1) + 18} name={n === 5 ? "fill-bg" : ""}>
            {`function ${n}`}
          </Txt>
        </g>
      ))}
      <Txt x={268} y={y(3) + 18} name="room fill-accent opacity-0" bold>
        room left
      </Txt>
      <Txt x={268} y={y(4) + 19} mono bold size={16} name="four">
        4
      </Txt>
      <Txt x={268} y={y(4) + 19} mono bold size={16} name="seven fill-danger opacity-0">
        7
      </Txt>
    </Film>
  );
}
