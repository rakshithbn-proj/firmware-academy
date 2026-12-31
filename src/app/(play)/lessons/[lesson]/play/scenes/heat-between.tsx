import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "`CTRL |= 0x02;` looks like one step. But it's three: **read**, change, **write**. The program has just read `0x31`.",
  "In this moment comes an **interrupt**: code that the chip runs at once, in the middle of your program, when something is urgent. The heater is too hot! It switches it off, and writes `0x30`.",
  "The program goes on, and knows nothing about that. It makes `0x33` out of its **old** `0x31`, and writes it.",
  "Now the heater is **on again**, although it's too hot. The change of the interrupt is lost.",
  "The same again, but this time the program **switches interrupts off** before it reads. The interrupt has to wait until `0x33` is written. Then it switches the heater off: `0x32`. Nothing is lost.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".heads", ON).to(".c0", ON).to(".read", ON, ">0.2");
  tl.addLabel("s1").to(".irq", ON).to(".c1", ON, ">0.2");
  tl.addLabel("s2").to(".change", ON).to(".write", ON, ">0.2").to(".c2", ON);
  tl.addLabel("s3").to(".again", ON);
  tl.addLabel("s4").to(".irq, .c1, .again", OFF).to(".waits", ON).to(".late", ON, ">0.4").to(".good", ON);
};

/** Lesson film: an interrupt changes the register between the program's read and write, then the same with interrupts off. */
export function InBetween({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 214" label="Three columns from top to bottom: the program, the register, and the interrupt.">
      <g className="heads opacity-0">
        <Txt x={60} y={20} mid bold>
          Program
        </Txt>
        <Txt x={170} y={20} mid bold>
          CTRL
        </Txt>
        <Txt x={280} y={20} mid bold>
          Interrupt
        </Txt>
      </g>
      <Box x={134} y={32} w={72} mono name="c0 opacity-0">
        0x31
      </Box>
      <Box x={8} y={32} w={104} tone="soft" name="read opacity-0">
        reads 0x31
      </Box>
      <Box x={228} y={76} w={104} tone="soft" name="irq opacity-0">
        heater off
      </Box>
      <Box x={134} y={76} w={72} mono name="c1 opacity-0">
        0x30
      </Box>
      <Box x={8} y={76} w={104} tone="soft" name="change opacity-0">
        makes 0x33
      </Box>
      <Box x={8} y={120} w={104} tone="soft" name="write opacity-0">
        writes 0x33
      </Box>
      <Box x={134} y={120} w={72} mono name="c2 opacity-0">
        0x33
      </Box>
      <Box x={228} y={76} w={104} tone="empty" name="waits opacity-0">
        waits
      </Box>
      <Box x={228} y={164} w={104} tone="soft" name="late opacity-0">
        heater off
      </Box>
      <Box x={134} y={164} w={72} mono tone="accent" name="late opacity-0">
        0x32
      </Box>
      <Txt x={8} y={184} bold name="good fill-accent opacity-0">
        Nothing is lost
      </Txt>
      <Txt x={170} y={188} mid bold size={15} name="again fill-danger opacity-0">
        Too hot, and on again
      </Txt>
    </Film>
  );
}
