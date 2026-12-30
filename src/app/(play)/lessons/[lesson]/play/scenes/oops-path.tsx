import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "`cat` is a small program that reads a file and shows it. Here the file is `/dev/pump`, so `cat` asks the **kernel** to read from the pump.",
  "The kernel passes that on to your driver, to its function `pump_read`. This is still the same task, but now it runs **inside the kernel**.",
  "The driver counts its reads in a struct, and `stats` is the pointer to it. `pump_read` writes to a field `0x10` bytes from there. But `stats` is **0**, so it writes to address `0x10`.",
  "There's nothing at that address. The processor stops the function, and the kernel writes its report: the **oops**.",
  "Then the kernel ends the task that got into trouble. That's `cat`, and that's why you saw **Killed**. The rest of the system goes on.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".ask", ON, ">0.2");
  tl.addLabel("s1").to(".pass", ON).to(".driver", ON, ">0.1");
  tl.addLabel("s2").to(".write", ON, ">0.2").to(".address", ON);
  tl.addLabel("s3").to(".address", OFF).to(".report", ON);
  tl.addLabel("s4").to(".cat", { opacity: 0.25, duration: 0.3 }).to(".killed", ON);
};

/** Lesson film: from cat through the kernel into the driver, and to an address with nothing behind it. */
export function WhatHappened({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 226" label="The program cat on top. Below it the kernel, with the driver's function pump_read inside.">
      <Box x={12} y={10} w={130} name="cat" mono size={14}>
        cat
      </Box>
      <Txt x={156} y={33} bold size={15} name="killed fill-danger opacity-0">
        Killed
      </Txt>
      <Arrow x={77} y={48} dy={24} name="ask opacity-0" tone="stroke-accent" />
      <Txt x={92} y={66} name="ask opacity-0">
        read /dev/pump
      </Txt>
      <rect x="12" y="78" width="316" height="138" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={316} y={100} bold name="fill-muted [text-anchor:end]">
        Kernel
      </Txt>
      <Arrow x={77} y={82} dy={22} name="pass opacity-0" tone="stroke-accent" />
      <Box x={24} y={110} w={130} name="driver opacity-0" tone="soft" mono size={14}>
        pump_read
      </Box>
      <Arrow x={158} y={127} dx={44} name="write opacity-0" tone="stroke-danger" />
      <Box x={210} y={110} w={106} name="write opacity-0" tone="empty" mono size={14}>
        0x10
      </Box>
      <Txt x={24} y={188} name="address opacity-0" size={14}>
        stats is 0, plus 0x10 for the field
      </Txt>
      <Txt x={24} y={188} bold name="report fill-danger opacity-0" size={14}>
        Oops: null pointer, address 0x10
      </Txt>
    </Film>
  );
}
