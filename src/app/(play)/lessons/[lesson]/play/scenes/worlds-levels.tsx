import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Dot } from "./worlds-map";

const CAPTIONS = [
  "The processor always runs at an **exception level**, EL for short. A higher number may do more. The app runs at EL0, and Linux at EL1. (EL2 is for running several systems at once. We don't need it.)",
  "The app needs a signature, and asks Linux. The instruction `svc` takes it **up** one level, to a place that Linux has chosen.",
  "Linux can't sign: the key is in the secure world. So it writes our request into memory, and runs `smc`. That goes up to the **monitor**, at EL3.",
  "Only the monitor can switch worlds. It does that, and starts the secure service. The service also runs at EL1, but on the **other side**.",
  "The answer goes back through the monitor too. Every step **down** is the instruction `eret`. So code gets up only through a door, and the higher level decides where the door leads.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  const go = (x: number, y: number) => tl.to(".dot", { x, y, duration: 0.7 });
  tl.addLabel("s0").from(".el", { opacity: 0, stagger: 0.3 }).to(".dot", on);
  tl.addLabel("s1").to(".svc", on);
  go(0, -64);
  tl.addLabel("s2").to(".smc", on);
  go(88, -132);
  tl.addLabel("s3");
  go(176, -64);
  tl.addLabel("s4").to(".eret", on);
  go(88, -132);
  go(0, -64);
  go(0, 0);
  tl.to(".x", off, "<");
};

/** Lesson film: a request goes up from the app to Linux, to the monitor, and down into the secure world. */
export function UpThroughTheLevels({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 226" label="The monitor on top at level 3. Below it Linux and the secure service at level 1, and the app at level 0.">
      <Txt x={82} y={18} mid name="fill-muted">
        Normal world
      </Txt>
      <Txt x={258} y={18} mid name="fill-muted">
        Secure world
      </Txt>
      <Level x={8} y={26} width={324} text="Monitor" level="EL3" secure />
      <Level x={8} y={94} width={148} text="Linux" level="EL1" />
      <Level x={184} y={94} width={148} text="Service" level="EL1" secure />
      <Level x={8} y={158} width={148} text="App" level="EL0" />
      <Txt x={90} y={153} mono bold name="svc fill-accent opacity-0">
        svc
      </Txt>
      <Txt x={90} y={86} mono bold name="smc fill-accent opacity-0">
        smc
      </Txt>
      <Txt x={214} y={86} mono bold name="eret fill-accent opacity-0">
        eret
      </Txt>
      <Dot x={82} y={194} name="dot fill-danger" />
    </Film>
  );
}

function Level({ x, y, width, text, level, secure }: { x: number; y: number; width: number; text: string; level: string; secure?: boolean }) {
  return (
    <g className="el">
      <rect x={x} y={y} width={width} height="46" rx="10" strokeWidth="2" className={secure ? "fill-surface stroke-accent" : "fill-surface-2 stroke-muted"} />
      <Txt x={x + 10} y={y + 19} bold size={14}>
        {text}
      </Txt>
      <Txt x={x + width - 10} y={y + 19} name="fill-muted [text-anchor:end]" size={14}>
        {level}
      </Txt>
    </g>
  );
}
