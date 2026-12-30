import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The names match now, and Linux calls `probe`. The fan needs a clock, so probe asks for it.",
  "But the clock has a driver of its own, and that one **hasn't started yet**. So the answer is: **not yet**.",
  "Probe hands \"not yet\" back to Linux and stops there. Linux puts the fan on a **waiting list** and goes on with the other drivers.",
  "One of them is the clock's driver. Now the clock is there.",
  "Linux goes through the waiting list and calls `probe` **again**, from the start. This time everything is there, and the fan turns.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".first", ON, ">0.2").to(".asks", ON, ">0.2");
  tl.addLabel("s1").to(".notyet", ON, ">0.2");
  tl.addLabel("s2").to(".first, .asks, .notyet", OFF).to(".list", ON);
  tl.addLabel("s3").to(".absent", OFF).to(".clock", ON);
  tl.addLabel("s4").to(".list", OFF).to(".second", ON).to(".turns", ON, ">0.3");
};

/** Lesson film: probe asks for a clock that isn't there yet, and is called again when it is. */
export function AskAgainLater({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="Three rows: the fan's probe, the clock's driver, and Linux's waiting list.">
      {["Fan", "Clock", "Waiting"].map((name, i) => (
        <g key={name}>
          <rect x="8" y={8 + i * 62} width="324" height="54" rx="10" className="fill-surface-2" />
          <Txt x={20} y={40 + i * 62} bold size={14}>
            {name}
          </Txt>
        </g>
      ))}
      <Box x={92} y={18} w={100} name="first opacity-0" tone="accent" mono>
        probe
      </Box>
      <Txt x={206} y={40} name="asks opacity-0">
        clock, please
      </Txt>
      <Box x={92} y={80} w={150} name="absent" tone="empty">
        no driver yet
      </Box>
      <Txt x={256} y={102} bold name="notyet fill-danger opacity-0">
        not yet
      </Txt>
      <Box x={92} y={80} w={150} name="clock opacity-0" tone="soft">
        ready
      </Box>
      <Box x={92} y={142} w={100} name="list opacity-0" tone="soft">
        fan
      </Box>
      <Box x={92} y={18} w={100} name="second opacity-0" tone="accent" mono>
        probe
      </Box>
      <Txt x={206} y={40} bold name="turns fill-accent opacity-0" size={14}>
        the fan turns
      </Txt>
    </Film>
  );
}
