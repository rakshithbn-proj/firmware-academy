import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "All three checks are fine, so B starts. It's really ours, and every byte is right. But it has a **bug**: it can't connect by radio.",
  "So it can't receive a repair either. 10,000 devices measure the weather, and are **silent**. That was the next morning.",
  "Better: the bootloader starts B only **on trial**. B has to write \"I'm fine\" into the flash. If that doesn't come, a timer, the **watchdog**, restarts the device.",
  "The bootloader sees: on trial, and no \"I'm fine\". So it starts **A** again. The old program can be reached, and waits for a better update.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".boot, .a, .b", { ...ON, stagger: 0.15 }).to(".toB", ON);
  tl.addLabel("s1").to(".silent", ON);
  tl.addLabel("s2").to(".silent", OFF).to(".trial", ON).to(".again", ON, ">0.3");
  tl.addLabel("s3").to(".toB, .again", OFF).to(".toA", ON).to(".back", ON);
};

/** Lesson film: a genuine program that can't be reached, and the trial start that saves it. */
export function SilentDevice({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="The bootloader on the left, and place A and place B on the right.">
      <Box x={8} y={52} w={98} h={40} name="boot opacity-0">
        Bootloader
      </Box>
      <Box x={176} y={14} w={154} h={42} tone="soft" name="a opacity-0">
        A: old program
      </Box>
      <Box x={176} y={88} w={154} h={42} name="b opacity-0">
        B: new program
      </Box>
      <Arrow x={112} y={109} dx={56} name="toB opacity-0" tone="stroke-accent" />
      <Arrow x={112} y={35} dx={56} name="toA opacity-0" tone="stroke-accent" />
      <Txt x={330} y={160} bold name="silent fill-danger opacity-0 [text-anchor:end]">
        Silent, no repair possible
      </Txt>
      <Txt x={138} y={98} mid bold size={12} name="trial fill-accent opacity-0">
        on trial
      </Txt>
      <Txt x={330} y={160} bold name="again opacity-0 [text-anchor:end]">
        No &quot;I&apos;m fine&quot;: restart
      </Txt>
      <Txt x={330} y={160} bold name="back fill-accent opacity-0 [text-anchor:end]">
        The old one answers again
      </Txt>
    </Film>
  );
}
