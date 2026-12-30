import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "A chip can sleep in several ways. In the **light** sleep, only the calculating stops. It still uses about 1000 µA.",
  "In the **middle** one, nearly all clocks stop. That's the 2 µA from before. The memory stays on, so the program goes on where it was.",
  "In the **deep** one, the memory is off as well. Only half a µA. But when it wakes up, it has forgotten everything, and starts **from the beginning**.",
  "The deeper the sleep, the less it uses, and the more it **loses**. That's the same for every chip. Only the names differ.",
];
const ROWS = [
  ["Light", "1000 µA", "yes"],
  ["Middle", "2 µA", "yes"],
  ["Deep", "0.5 µA", "no"],
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".head", ON).to(".r0", ON);
  tl.addLabel("s1").to(".r1", ON);
  tl.addLabel("s2").to(".r2", ON);
  tl.addLabel("s3").to(".less", ON);
};

/** Lesson film: three ways to sleep, what each uses and what it remembers. */
export function HowDeep({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="A table of three kinds of sleep, with the current and whether the chip remembers.">
      <g className="head opacity-0">
        <Txt x={18} y={26} bold name="fill-muted">
          Sleep
        </Txt>
        <Txt x={164} y={26} mid bold name="fill-muted">
          Uses
        </Txt>
        <Txt x={274} y={26} mid bold name="fill-muted">
          Remembers
        </Txt>
      </g>
      {ROWS.map(([name, uses, remembers], i) => (
        <g key={name} className={`r${i} opacity-0`}>
          <rect x="8" y={36 + i * 42} width="324" height="36" rx="8" className="fill-surface-2" />
          <Txt x={18} y={59 + i * 42} bold>
            {name}
          </Txt>
          <Txt x={164} y={59 + i * 42} mid bold name={i === 0 ? "fill-danger" : "fill-accent"}>
            {uses}
          </Txt>
          <Txt x={274} y={59 + i * 42} mid bold name={i === 2 ? "fill-danger" : "fill-accent"}>
            {remembers}
          </Txt>
        </g>
      ))}
      <Txt x={170} y={184} mid bold name="less opacity-0">
        Deeper: uses less, loses more
      </Txt>
    </Film>
  );
}
