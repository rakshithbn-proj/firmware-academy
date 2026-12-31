import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "\"The brake should react quickly.\" Everybody agrees, and nobody can **test** it. How quick is quickly?",
  "So put a number in: within **50 ms** of the pedal. Now it's a requirement. Each test can say yes or no.",
  "Next, ask **what** has to happen, without choosing a chip yet: measure the pedal, send a message, calculate, send a message, move the brake. Five stages.",
  "All five have to share the 50 ms. That's the **budget**. Each stage gets a part of it, and together they have to fit.",
];
const STAGES = ["Sensor", "Msg", "Calc", "Msg", "Motor"];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".wish", ON);
  tl.addLabel("s1").to(".wish", OFF).to(".number", ON);
  tl.addLabel("s2").to(".stage", { ...ON, stagger: 0.2 });
  tl.addLabel("s3").to(".bar", ON).to(".share", { ...ON, stagger: 0.15 }).to(".fits", ON);
};

/** Lesson film: from a wish to a number, to stages, to a budget. */
export function BeforeTheBoxes({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="A sentence at the top, five stages below it, and a bar of 50 milliseconds that they share.">
      <Box x={70} y={10} w={200} tone="empty" name="wish opacity-0">
        Reacts quickly
      </Box>
      <Box x={70} y={10} w={200} tone="accent" name="number opacity-0">
        Within 50 ms
      </Box>
      {STAGES.map((s, i) => (
        <g key={i} className="stage opacity-0">
          {i > 0 && <path d={`M${i * 66} 87 h10`} strokeWidth="2.5" className="stroke-muted" />}
          <Box x={10 + i * 66} y={70} w={56} size={12}>
            {s}
          </Box>
        </g>
      ))}
      <rect x="10" y="126" width="320" height="30" rx="6" strokeWidth="2" className="bar fill-surface-2 stroke-muted opacity-0" />
      {STAGES.map((_, i) => (
        <rect key={i} x={12 + i * 50} y="128" width="46" height="26" rx="4" className="share fill-accent opacity-0" />
      ))}
      <Txt x={326} y={182} bold name="fits opacity-0 [text-anchor:end]">
        50 ms for all five together
      </Txt>
    </Film>
  );
}
