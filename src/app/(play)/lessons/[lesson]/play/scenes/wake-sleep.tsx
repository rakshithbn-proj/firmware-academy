import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";
import { Gpu } from "./wake-path";

const CAPTIONS = [
  "When you switch the laptop on, the driver **loads the firmware** into the command processor's own small memory. Without it, that processor can't do anything.",
  "The laptop goes to sleep, and the GPU's power is cut to save the battery. That memory **loses everything**.",
  "Waking up. The driver thinks the GPU is as it was before. It writes the job, rings the doorbell, and **nobody hears it**.",
  "After ten seconds the driver gives up on the job and **resets** the GPU. The reset loads the firmware again. That's why everything works afterwards.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".loaded", ON, ">0.3");
  tl.addLabel("s1").to(".loaded", OFF, ">0.2").to(".empty", ON);
  tl.addLabel("s2").to(".commands", ON).to(".bell", ON, ">0.2").to(".silence", ON, ">0.2");
  tl.addLabel("s3").to(".silence, .bell, .empty", OFF).to(".reset", ON).to(".loaded", ON, ">0.2").to(".commands", OFF, ">0.2").to(".done", ON);
};

/** Lesson film: sleep empties the command processor's memory, and only the reset fills it again. */
export function FirmwareGone({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 240" label="The same driver, queue and GPU. Below the command processor is the memory for its firmware.">
      <Gpu cores={false} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={208 + i * 28} y="63" width="22" height="22" rx="4" className="commands fill-accent opacity-0" />
      ))}
      <Txt x={316} y={80} bold size={14} name="done fill-accent opacity-0 [text-anchor:end]">
        done
      </Txt>
      <Box x={24} y={134} w={94} name="bell opacity-0" tone="accent">
        Doorbell
      </Box>
      <Box x={128} y={184} w={188} name="loaded opacity-0" tone="soft">
        firmware
      </Box>
      <Box x={128} y={184} w={188} name="empty opacity-0" tone="empty">
        empty
      </Box>
      <Txt x={24} y={206} bold name="silence fill-danger opacity-0">
        no answer
      </Txt>
      <Txt x={24} y={206} bold name="reset fill-accent opacity-0">
        reset
      </Txt>
    </Film>
  );
}
