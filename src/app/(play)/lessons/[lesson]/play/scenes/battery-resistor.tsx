import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, ON, Txt } from "./draw";

const CAPTIONS = [
  "Awake every 2 seconds, and the middle sleep in between: 12 µA on average. On paper that's **two years**. The boards are built.",
  "On the board there's a **resistor** of 10,000 ohms. One end is at the board's supply, 3.3 V. The other end is at a pin, one of the chip's connections. While the chip sleeps, it holds this pin **low**, at 0 V.",
  "3.3 V at one end, 0 V at the other. So a current flows through the resistor, all the time: 3.3 V / 10,000 ohms = **330 µA**. The chip is asleep. The resistor isn't.",
  "330 + 12 = 342 µA, and the battery is empty after **27 days**. The code calculates everything correctly. One pin is set wrong.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".chip", ON).to(".twelve", ON);
  tl.addLabel("s1").to(".wire", ON).to(".low", ON);
  tl.addLabel("s2").to(".flow", ON).to(".ua", ON);
  tl.addLabel("s3").to(".days", ON);
};

/** Lesson film: a resistor on a pin that's held low uses far more than the chip. */
export function ForgottenResistor({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 202" label="A resistor between 3.3 volts and a pin of the sleeping chip.">
      <Box x={190} y={92} w={138} h={50} tone="soft" name="chip opacity-0">
        Chip, asleep
      </Box>
      <Txt x={259} y={82} mid bold name="twelve fill-accent opacity-0">
        12 µA
      </Txt>
      <g className="wire opacity-0">
        <Txt x={64} y={22} mid bold>
          3.3 V
        </Txt>
        <path d="M64 28 V40 M64 88 V117 H188" fill="none" strokeWidth="3" className="stroke-muted" />
        <Box x={48} y={40} w={32} h={48} />
        <Txt x={90} y={68} size={12}>
          10,000 ohms
        </Txt>
      </g>
      <Txt x={146} y={108} mid bold name="low opacity-0">
        low, 0 V
      </Txt>
      <Arrow x={34} y={34} dy={64} name="flow opacity-0" tone="stroke-danger" />
      <Txt x={64} y={142} mid bold name="ua fill-danger opacity-0">
        330 µA
      </Txt>
      <Txt x={326} y={186} bold size={15} name="days fill-danger opacity-0 [text-anchor:end]">
        342 µA: empty after 27 days
      </Txt>
    </Film>
  );
}
