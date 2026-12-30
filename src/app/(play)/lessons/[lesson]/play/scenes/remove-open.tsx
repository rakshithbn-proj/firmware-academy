import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The fan also has a file, `/dev/fan`. A program has **opened** it, to read the fan's speed. The speed is in memory that the driver took with `devm_`.",
  "Now the driver is removed. Linux gives back everything it took, and the memory too. The program doesn't know that. Its file is **still open**.",
  "It reads the speed again, and reaches memory that belongs to somebody else by now. This is called **use after free**, and it can crash the system.",
  "Now the same again, done right. The memory has **two users**, so it gets a count. The driver leaves: 1 user left. The program closes the file: 0. **Only now** may the memory go.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".opened", ON, ">0.3");
  tl.addLabel("s1").to(".driver", { opacity: 0.15 }, ">0.2").to(".speed", OFF).to(".gone", ON);
  tl.addLabel("s2").to(".opened", OFF).to(".bad", ON).to(".free", ON);
  tl.addLabel("s3").to(".bad, .gone, .free", OFF).to(".speed, .opened", ON).to(".two", ON, ">0.2").to(".two", OFF, ">0.5").to(".one", ON);
};

/** Lesson film: a program reads the driver's memory after the driver has left. */
export function StillOpen({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 186" label="A program and a driver, both using one piece of memory.">
      <Box x={12} y={14} w={130} h={42}>
        Program
      </Box>
      <Box x={198} y={14} w={130} h={42} name="driver" tone="soft">
        Driver
      </Box>
      <Arrow x={78} y={60} dy={44} name="opened opacity-0" tone="stroke-accent" />
      <Txt x={90} y={86} name="opened opacity-0" bold>
        /dev/fan
      </Txt>
      <Arrow x={78} y={60} dy={44} name="bad opacity-0" tone="stroke-danger" />
      <Arrow x={262} y={60} dy={44} name="driver" />
      <Box x={12} y={110} w={316} h={42} name="speed" tone="soft" size={14}>
        memory: speed 1200
      </Box>
      <Box x={12} y={110} w={316} h={42} name="gone opacity-0" tone="empty" size={14}>
        given back
      </Box>
      <Txt x={170} y={176} mid bold size={14} name="free fill-danger opacity-0">
        Use after free
      </Txt>
      <Txt x={170} y={176} mid bold size={14} name="two fill-accent opacity-0">
        Users: 2
      </Txt>
      <Txt x={170} y={176} mid bold size={14} name="one fill-accent opacity-0">
        Users: 1, so the memory stays
      </Txt>
    </Film>
  );
}
