import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "A message has 125 bytes **on average**: 80 bytes of data, and a **header** of 45, with the address and so on. A link counts in **bits**. A byte has 8, so that's 1000 bits.",
  "The link sends 1,000,000 bits a second. So one message takes **1 ms**, and at most 1000 fit into a second.",
  "600 messages a second: the link is 60 % full. 950 messages: **95 %**. It looks as if there's still room.",
  "And if you forget the 8? Then you get 12 %, and don't understand anything any more. So always ask: **bits or bytes?**",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".message", ON).to(".bits", ON, ">0.2");
  tl.addLabel("s1").to(".time", ON);
  tl.addLabel("s2").to(".bar", ON).to(".b60", ON).to(".t60", ON).to(".b95", ON, ">0.6").to(".t60", OFF).to(".t95", ON);
  tl.addLabel("s3").to(".b60, .b95, .t95", OFF).to(".b12", ON).to(".t12", ON);
};

/** Lesson film: from bytes to bits, to milliseconds, to how full the link is. */
export function HowFull({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="A message with its data and header, how long it takes, and a bar that shows how full the link is.">
      <g className="message opacity-0">
        <Box x={10} y={10} w={204} tone="soft">
          80 bytes of data
        </Box>
        <Box x={218} y={10} w={112}>
          45 header
        </Box>
      </g>
      <Txt x={10} y={70} bold size={15} name="bits opacity-0">
        125 bytes × 8 = 1000 bits
      </Txt>
      <Txt x={10} y={96} bold size={15} name="time fill-accent opacity-0">
        1 ms per message, 1000 a second
      </Txt>
      <rect x="10" y="116" width="320" height="34" rx="8" strokeWidth="2" className="bar fill-surface-2 stroke-muted opacity-0" />
      <rect x="12" y="118" width={316 * 0.6} height="30" rx="6" className="b60 fill-accent opacity-0" />
      <rect x="12" y="118" width={316 * 0.95} height="30" rx="6" className="b95 fill-danger opacity-0" />
      <rect x="12" y="118" width={316 * 0.12} height="30" rx="6" className="b12 fill-muted opacity-0" />
      <Txt x={330} y={178} bold name="t60 opacity-0 [text-anchor:end]">
        600 messages: 60 % full
      </Txt>
      <Txt x={330} y={178} bold name="t95 fill-danger opacity-0 [text-anchor:end]">
        950 messages: 95 % full
      </Txt>
      <Txt x={330} y={178} bold name="t12 opacity-0 [text-anchor:end]">
        Without the 8: 12 %, and wrong
      </Txt>
    </Film>
  );
}
