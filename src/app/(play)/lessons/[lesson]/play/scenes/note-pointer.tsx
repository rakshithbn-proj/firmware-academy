import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "`config` is a pointer to the settings of a sensor. Its value is `0x20000400`: that's where the settings **start**.",
  "One of the settings is `rate`. It's `0x0C` bytes from the start. So for `config->rate`, the core adds the two, and reads address `0x2000040C`. There it finds a 5.",
  "That morning the sensor didn't answer. So nobody filled `config` in, and it's still **0**. The core adds again, and gets `0x0000000C`.",
  "On this chip there's **no memory** at that address. The read can't work. That's a **fault**: the core leaves the program and starts the fault handler.",
  "On most devices that handler is just an endless loop. The station is silent. But before it went there, the core **wrote a note**.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").to(".good", on, ">0.2");
  tl.addLabel("s1").to(".plus", on).to(".sum", on, ">0.4").to(".five", on, ">0.4");
  tl.addLabel("s2").to(".good, .sum, .five", off).to(".null", on).to(".bad", on, ">0.4");
  tl.addLabel("s3").to(".nothing", on, ">0.2");
  tl.addLabel("s4").to(".noted", on, ">0.2");
};

/** Lesson film: pointer plus place gives the address, with a good pointer and with 0. */
export function NotThere({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 204" label="The value of the pointer config, plus the place of the field rate, gives the address that the core reads.">
      {["config", "place of rate", "address"].map((name, i) => (
        <g key={name}>
          <rect x="12" y={12 + i * 42} width="316" height="34" rx="8" className="fill-surface-2" />
          <Txt x={24} y={34 + i * 42} bold size={14}>
            {name}
          </Txt>
        </g>
      ))}
      <Txt x={316} y={34} mono bold size={15} name="good opacity-0 [text-anchor:end]">
        0x20000400
      </Txt>
      <Txt x={316} y={34} mono bold size={15} name="null fill-danger opacity-0 [text-anchor:end]">
        0x00000000
      </Txt>
      <Txt x={316} y={76} mono bold size={15} name="plus opacity-0 [text-anchor:end]">
        + 0x0C
      </Txt>
      <Txt x={316} y={118} mono bold size={15} name="sum fill-accent opacity-0 [text-anchor:end]">
        0x2000040C
      </Txt>
      <Txt x={316} y={118} mono bold size={15} name="bad fill-danger opacity-0 [text-anchor:end]">
        0x0000000C
      </Txt>
      <Txt x={24} y={160} bold size={15} name="five fill-accent opacity-0">
        It reads: rate is 5
      </Txt>
      <Txt x={24} y={160} bold size={15} name="nothing fill-danger opacity-0">
        No memory there: fault
      </Txt>
      <Txt x={24} y={188} bold size={15} name="noted opacity-0">
        The note: what kind, address, where
      </Txt>
    </Film>
  );
}
