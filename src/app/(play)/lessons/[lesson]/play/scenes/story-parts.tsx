import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "Tell it in four parts. **Situation**: what was at risk? **Task**: what was your job? Together, half a minute is enough.",
  "**Action**: what did you do? Which ways were there, and why did you take this one? This gets more than **half** of the time.",
  "**Result**: what came of it, in numbers? And what do you do differently today?",
  "The first letters are **STAR**. Three minutes in all. If it's longer, nobody listens any more.",
];
const PARTS = [
  { name: "Situation", at: 0, s: 18 },
  { name: "Task", at: 18, s: 18 },
  { name: "Action", at: 36, s: 108 },
  { name: "Result", at: 144, s: 36 },
];
const X = (s: number) => 100 + s * 1.24;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".p0, .p1", { ...ON, stagger: 0.3 });
  tl.addLabel("s1").to(".p2", ON);
  tl.addLabel("s2").to(".p3", ON);
  tl.addLabel("s3").to(".star", ON);
};

/** Lesson film: the four parts of a story, and how long each may take. */
export function FourParts({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Four rows with bars over three minutes. The action has by far the longest bar.">
      {PARTS.map(({ name, at, s }, i) => (
        <g key={name}>
          <rect x="8" y={8 + i * 40} width="324" height="34" rx="8" className="fill-surface-2" />
          <g className={`p${i} opacity-0`}>
            <Txt x={18} y={30 + i * 40} bold>
              {name}
            </Txt>
            <rect x={X(at)} y={13 + i * 40} width={s * 1.24} height="24" rx="5" className="fill-accent" />
          </g>
        </g>
      ))}
      <g className="star opacity-0">
        {[0, 1, 2, 3].map((m) => (
          <Txt key={m} x={X(m * 60)} y={188} size={12} mid name="fill-muted">
            {`${m} min`}
          </Txt>
        ))}
      </g>
    </Film>
  );
}
