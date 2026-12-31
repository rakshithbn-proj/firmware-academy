import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The driver chip has its second switch now. For the computer, somebody has an idea: calculate the braking force **twice** on the same core, and compare. If the two differ, stop.",
  "A disturbance hits the first calculation. 90 and 40 aren't the same, so it's **noticed**. Good.",
  "But now the core itself is broken. **Both** calculations run on it, and both give 90. They're the same, so nobody notices. The car brakes.",
  "Then two separate chips? Not if they **share** something, such as the power supply. If only 5 in 100 failures have such a **common cause**, both fail together **far more often** than two chips that share nothing: here, 50,000 times as often.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".core", ON).to(".ok1, .ok2", ON).to(".same", ON);
  tl.addLabel("s1").to(".ok1, .same", OFF).to(".bad1", ON).to(".differ", ON);
  tl.addLabel("s2").to(".ok2, .differ", OFF).to(".broken", ON).to(".bad2", ON).to(".fooled", ON);
  tl.addLabel("s3").to(".core, .broken, .bad1, .bad2, .fooled", OFF).to(".chips", ON).to(".supply", ON, ">0.2").to(".often", ON, ">0.2");
};

/** Lesson film: two calculations on one core are wrong together. */
export function TwiceTheSame({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="Two calculations inside one core, and below them the comparison.">
      <g className="core opacity-0">
        <rect x="20" y="10" width="300" height="96" rx="12" strokeWidth="2" className="fill-surface-2 stroke-muted" />
        <Txt x={34} y={32} bold>
          One core
        </Txt>
      </g>
      <g className="broken opacity-0">
        <rect x="20" y="10" width="300" height="96" rx="12" strokeWidth="3" fill="none" className="stroke-danger" />
        <Txt x={306} y={32} bold name="fill-danger [text-anchor:end]">
          broken
        </Txt>
      </g>
      <Box x={36} y={50} w={126} h={40} tone="soft" name="ok1 opacity-0">
        First: 40
      </Box>
      <Box x={36} y={50} w={126} h={40} tone="danger" name="bad1 opacity-0">
        First: 90
      </Box>
      <Box x={178} y={50} w={126} h={40} tone="soft" name="ok2 opacity-0">
        Second: 40
      </Box>
      <Box x={178} y={50} w={126} h={40} tone="danger" name="bad2 opacity-0">
        Second: 90
      </Box>
      <Txt x={170} y={146} mid bold size={15} name="same fill-accent opacity-0">
        The same: go on
      </Txt>
      <Txt x={170} y={146} mid bold size={15} name="differ fill-accent opacity-0">
        Different: stop
      </Txt>
      <Txt x={170} y={146} mid bold size={15} name="fooled fill-danger opacity-0">
        The same: go on, and brake
      </Txt>
      <g className="chips opacity-0">
        <Box x={36} y={14} w={126} h={40} tone="soft">
          First chip
        </Box>
        <Box x={178} y={14} w={126} h={40} tone="soft">
          Second chip
        </Box>
      </g>
      <g className="supply opacity-0">
        <path d="M99 56 v26 M241 56 v26" strokeWidth="2.5" className="stroke-danger" />
        <Box x={80} y={84} w={180} h={36} tone="danger">
          One power supply
        </Box>
      </g>
      <Txt x={170} y={152} mid bold size={15} name="often fill-danger opacity-0">
        50,000 times as often
      </Txt>
    </Film>
  );
}
