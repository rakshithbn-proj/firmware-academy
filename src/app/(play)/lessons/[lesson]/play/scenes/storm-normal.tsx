import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Doing, InPort, Port } from "./storm-port";

const CAPTIONS = [
  "A byte comes in over the cable: `0x41`. The port keeps it in `data`, and sets a bit in `status`. `0x20` means: **a byte is waiting**.",
  "While that bit is set, the port **keeps asking** for the processor. So the main loop is paused, and our handler starts.",
  "The handler reads `status`, sees `0x20`, and fetches the byte. That **clears the bit**. The port stops asking.",
  "The handler returns, and the main loop goes on where it was. The port is ready for the next byte.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").to(".wire", on).to(".wire", { x: -44, y: 38, duration: 0.8 }).to(".byte", on).to(".wire", off, "<").to(".st0", off, ">0.2").to(".st20", on);
  tl.addLabel("s1").to(".asking", on).to(".runs", off, ">0.3").to(".paused", on).to(".reads", on);
  tl.addLabel("s2").to(".byte", off).to(".got", on).to(".st20", off, ">0.3").to(".st0", on).to(".asking", off, ">0.2");
  tl.addLabel("s3").to(".reads, .got, .paused", off).to(".runs", on);
};

/** Lesson film: a byte arrives, the port asks, and reading the byte ends the request. */
export function AsksUntilAnswered({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 218" label="The serial port with its data and status, and below it the handler and the main loop.">
      <Port />
      <InPort box="data" name="byte opacity-0">
        0x41
      </InPort>
      <InPort box="status" name="st0">
        0x00
      </InPort>
      <InPort box="status" name="st20 fill-accent opacity-0">
        0x20
      </InPort>
      <Txt x={110} y={40} mid mono bold size={15} name="wire fill-accent opacity-0">
        0x41
      </Txt>
      <Doing row={0} name="reads opacity-0">
        runs
      </Doing>
      <Txt x={150} y={144} name="got fill-accent opacity-0" bold size={14}>
        got 0x41
      </Txt>
      <Doing row={1} name="runs">
        runs
      </Doing>
      <Doing row={1} name="paused opacity-0">
        paused
      </Doing>
    </Film>
  );
}
