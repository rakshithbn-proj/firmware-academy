import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Now you draw the **blocks**: a temperature sensor, a chip with memory, a radio, and one battery for all of them. On the other side is the farmer.",
  "Then follow **one value**. Every 10 minutes a small clock wakes the chip. It reads 21.5 degrees from the sensor.",
  "The chip **saves** the value first. If there's no connection now, it isn't lost.",
  "Then the radio goes on, sends the value, and goes off again. After about a second, everything **sleeps**.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".block", { ...ON, stagger: 0.15 });
  tl.addLabel("s1").to(".v1", ON);
  tl.addLabel("s2").to(".v1", OFF).to(".v2", ON);
  tl.addLabel("s3").to(".air", ON).to(".v3", ON).to(".sleeps", ON, ">0.3");
};

/** A value on its way. */
function Value({ x, y, name }: { x: number; y: number; name: string }) {
  return (
    <Box x={x} y={y} w={48} h={26} tone="accent" name={`${name} opacity-0`}>
      21.5
    </Box>
  );
}

/** Lesson film: the blocks of the sensor, and one temperature on its way through them. */
export function FollowOneValue({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 208" label="Sensor, chip and radio in a row, the memory below the chip, the battery below all three, and the farmer on the right.">
      <Box x={6} y={40} w={64} name="block opacity-0">
        Sensor
      </Box>
      <Box x={96} y={40} w={64} name="block opacity-0">
        Chip
      </Box>
      <Box x={186} y={40} w={64} name="block opacity-0">
        Radio
      </Box>
      <g className="block opacity-0">
        <Arrow x={72} y={57} dx={20} />
        <Arrow x={162} y={57} dx={20} />
        <path d="M128 76 v16" strokeWidth="2.5" className="stroke-muted" />
      </g>
      <Box x={90} y={94} w={76} name="block opacity-0">
        Memory
      </Box>
      <Box x={6} y={150} w={244} name="block opacity-0">
        Battery
      </Box>
      <Box x={272} y={40} w={64} tone="soft" name="block opacity-0">
        Farmer
      </Box>
      <Value x={56} y={8} name="v1" />
      <Value x={172} y={98} name="v2" />
      <path d="M252 57 h18" strokeWidth="2.5" strokeDasharray="4 4" className="air stroke-accent opacity-0" />
      <Value x={236} y={8} name="v3" />
      <Txt x={128} y={202} mid bold name="sleeps fill-accent opacity-0">
        All asleep for 10 minutes
      </Txt>
    </Film>
  );
}
