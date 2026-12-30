import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, ON, Txt } from "./draw";
import { Core, Holder, TheLock } from "./lock-two";

const CAPTIONS = [
  "The same again, on another day. `read()` runs on core 1 and takes the lock.",
  "But this time, the interrupt comes to **the same core**. So Linux stops `read()` right there, with the lock in its hand, and starts the handler.",
  "The handler wants the lock, and waits: free now? free now?",
  "Only `read()` can free it. But `read()` can't go on until the handler is done. And the handler waits for the lock. **Each waits for the other, for ever.**",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".read", ON).to(".key1", ON, ">0.3");
  tl.addLabel("s1").to(".read", { opacity: 0.35, duration: 0.3 }).to(".stopped", ON).to(".handler", ON, ">0.2");
  tl.addLabel("s2").to(".spin", ON);
  tl.addLabel("s3").to(".stuck", ON, ">0.2");
};

/** Lesson film: the handler interrupts the holder of the lock on its own core. */
export function OnTheSameCore({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 214" label="One core with read() and the handler on it, and the lock below.">
      <Core x={8} w={324} name="Core 1" />
      <Box x={22} y={42} w={128} name="read opacity-0" tone="soft" mono>
        read()
      </Box>
      <Txt x={86} y={98} mid bold name="stopped fill-muted opacity-0">
        stopped
      </Txt>
      <Box x={190} y={42} w={128} name="handler opacity-0" tone="soft">
        handler
      </Box>
      <Txt x={254} y={98} mid bold name="spin fill-danger opacity-0">
        free now? free now?
      </Txt>
      <TheLock>
        <Holder name="key1 opacity-0">read() has it</Holder>
      </TheLock>
      <Txt x={170} y={204} mid bold size={15} name="stuck fill-danger opacity-0">
        Core 1: busy at 100 %, for ever
      </Txt>
    </Film>
  );
}
