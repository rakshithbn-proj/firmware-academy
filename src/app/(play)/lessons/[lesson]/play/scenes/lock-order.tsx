import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, ON, Txt } from "./draw";
import { Core } from "./lock-two";

const CAPTIONS = [
  "The driver has grown. It has a second lock now, for its settings. So there are two: `events` and `config`. Some functions need **both**.",
  "On core 1, `read()` takes `events` first. At the same moment, on core 2, `setup()` takes `config` first.",
  "Now `read()` also wants `config`. That's taken, so it waits.",
  "And `setup()` wants `events`. That's taken too. Each has what the other one needs, and **nobody lets go**. This is a **deadlock**.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".locks", ON, ">0.2");
  tl.addLabel("s1").to(".who", ON).to(".has1", ON, ">0.2").to(".has2", ON, "<");
  tl.addLabel("s2").to(".wants1", ON, ">0.2");
  tl.addLabel("s3").to(".wants2", ON, ">0.2").to(".dead", ON);
};

/** Lesson film: two cores take two locks in opposite orders. */
export function TwoOrders({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 214" label="Two cores, and two locks below them, called events and config.">
      <Core x={8} name="Core 1" />
      <Core x={176} name="Core 2" />
      <Box x={22} y={42} w={128} name="who opacity-0" tone="soft" mono>
        read()
      </Box>
      <Box x={190} y={42} w={128} name="who opacity-0" tone="soft" mono>
        setup()
      </Box>
      <Txt x={86} y={98} mid bold name="wants1 fill-danger opacity-0">
        waits for config
      </Txt>
      <Txt x={254} y={98} mid bold name="wants2 fill-danger opacity-0">
        waits for events
      </Txt>
      <Box x={8} y={130} w={156} h={42} name="locks opacity-0" size={14}>
        events
      </Box>
      <Box x={176} y={130} w={156} h={42} name="locks opacity-0" size={14}>
        config
      </Box>
      <Box x={8} y={130} w={156} h={42} name="has1 opacity-0" tone="accent" size={14}>
        events: read()
      </Box>
      <Box x={176} y={130} w={156} h={42} name="has2 opacity-0" tone="accent" size={14}>
        config: setup()
      </Box>
      <Txt x={170} y={202} mid bold size={15} name="dead fill-danger opacity-0">
        Deadlock
      </Txt>
    </Film>
  );
}
