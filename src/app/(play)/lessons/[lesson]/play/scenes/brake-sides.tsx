import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The way of a braking command: the sensor feels the pedal, the computer decides, the driver chip lets current through, and the motor brakes. A **watchdog** watches the computer.",
  "First, go through the **parts**, one by one: how can this one fail, and what happens then? This is called **FMEA**. It finds failures nobody had thought of.",
  "Then start at the other end, with the **hazard**, and ask: what could cause it? This is a **fault tree**. On the left: the driver chip is stuck and lets current through all the time.",
  "On the right: the computer is wrong, **and** the watchdog doesn't stop it. That takes two failures at once. On the left, **one is enough**.",
];
const PARTS = ["Sensor", "Computer", "Driver chip", "Motor"];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".part", { ...ON, stagger: 0.2 }).to(".dog", ON);
  tl.addLabel("s1").to(".ask", { ...ON, stagger: 0.25 });
  tl.addLabel("s2").to(".part, .dog, .ask", OFF).to(".top", ON).to(".left", ON);
  tl.addLabel("s3").to(".right", ON).to(".one", ON, ">0.2");
};

/** Lesson film: the same brake, part by part and then from the hazard down. */
export function FromTwoSides({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="First the parts of the brake in a row, then a tree of what can make it brake by itself.">
      <g className="dog opacity-0">
        <path d="M127 56 v20" strokeWidth="2.5" className="stroke-accent" />
        <Box x={84} y={20} w={86} tone="soft">
          Watchdog
        </Box>
      </g>
      {PARTS.map((p, i) => (
        <g key={p} className="part opacity-0">
          {i > 0 && <path d={`M${4 + i * 86 - 12} 95 h12`} strokeWidth="2.5" className="stroke-muted" />}
          <Box x={4 + i * 86} y={78} w={74} size={12}>
            {p}
          </Box>
        </g>
      ))}
      {PARTS.map((p, i) => (
        <Txt key={p} x={41 + i * 86} y={136} mid bold name="ask fill-accent opacity-0">
          fails?
        </Txt>
      ))}
      <Box x={90} y={8} w={160} tone="danger" name="top opacity-0">
        Brakes by itself
      </Box>
      <g className="left opacity-0">
        <path d="M130 44 L76 82" strokeWidth="2.5" className="stroke-muted" />
        <Box x={8} y={84} w={136}>
          Driver chip stuck
        </Box>
      </g>
      <Txt x={76} y={140} mid bold name="one fill-danger opacity-0">
        One is enough
      </Txt>
      <g className="right opacity-0">
        <path d="M210 44 L254 82" strokeWidth="2.5" className="stroke-muted" />
        <Box x={184} y={84} w={140}>
          Computer wrong
        </Box>
        <Txt x={254} y={138} mid bold>
          and
        </Txt>
        <Box x={184} y={148} w={140}>
          Watchdog fails
        </Box>
      </g>
      <Txt x={170} y={72} mid bold name="right opacity-0">
        or
      </Txt>
    </Film>
  );
}
