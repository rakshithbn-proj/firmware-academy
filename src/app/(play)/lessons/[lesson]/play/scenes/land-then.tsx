import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "So take **two pairs**. The first one flies. The second one calculates along, and is ready.",
  "In the first pair, the two computers differ. It switches itself off, just as before.",
  "The second pair **flies on**. This is called **fail-operational**: after one failure, it still works.",
  "After a second failure, it would be over. So the question is: how **often** does that happen?",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".first, .second, .plane", { ...ON, stagger: 0.2 }).to(".way1", ON);
  tl.addLabel("s1").to(".way1", OFF).to(".dead", ON);
  tl.addLabel("s2").to(".way2", ON).to(".on", ON);
  tl.addLabel("s3").to(".on", OFF).to(".often", ON);
};

/** Lesson film: with two pairs, one can switch itself off and the plane still flies. */
export function AndThen({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 172" label="Two pairs of computers on the left, and the plane on the right.">
      <Box x={12} y={16} w={130} h={44} tone="soft" name="first opacity-0">
        First pair
      </Box>
      <Box x={12} y={16} w={130} h={44} tone="danger" name="dead opacity-0">
        First pair: off
      </Box>
      <Box x={12} y={86} w={130} h={44} tone="soft" name="second opacity-0">
        Second pair
      </Box>
      <Box x={236} y={51} w={92} h={44} name="plane opacity-0">
        Plane
      </Box>
      <Arrow x={150} y={62} dx={76} name="way1 opacity-0" tone="stroke-accent" />
      <Arrow x={150} y={86} dx={76} name="way2 opacity-0" tone="stroke-accent" />
      <Txt x={328} y={158} bold name="on fill-accent opacity-0 [text-anchor:end]">
        The plane still flies
      </Txt>
      <Txt x={328} y={158} bold name="often opacity-0 [text-anchor:end]">
        How often do both go off?
      </Txt>
    </Film>
  );
}
