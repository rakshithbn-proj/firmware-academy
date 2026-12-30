import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Which airport? Over the mountain or around it? What about the storm? The **planner** decides. It's a big, clever program, and nobody can test it for every situation.",
  "So a second, very **simple** program checks each route: high enough? Runway long enough? Enough fuel?",
  "The planner sends a route that's too low over the mountain. The checker doesn't know a better one. But it sees that this one is wrong, and says **no**.",
  "The planner tries again, and this route is fine. So the clever part may make mistakes, and only the **small** part has to be proven.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".planner", ON);
  tl.addLabel("s1").to(".checker", ON).to(".flies", ON);
  tl.addLabel("s2").to(".low", ON).to(".no", ON, ">0.3");
  tl.addLabel("s3").to(".low, .no", OFF).to(".fine", ON).to(".yes", ON, ">0.3");
};

/** Lesson film: a clever planner that may be wrong, and a simple checker that may not. */
export function CleverPart({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 166" label="A big planner on the left, a small checker in the middle, and the flying computers on the right.">
      <Box x={8} y={16} w={112} h={92} name="planner opacity-0">
        Planner
      </Box>
      <Box x={150} y={44} w={80} h={36} tone="accent" name="checker opacity-0">
        Checker
      </Box>
      <Box x={262} y={44} w={70} h={36} tone="soft" name="flies opacity-0">
        Flies
      </Box>
      <Arrow x={123} y={62} dx={23} name="low opacity-0" tone="stroke-danger" />
      <Txt x={134} y={136} mid bold name="low fill-danger opacity-0">
        Route: 200 m too low
      </Txt>
      <Txt x={246} y={34} mid bold size={15} name="no fill-danger opacity-0">
        no
      </Txt>
      <Arrow x={123} y={62} dx={23} name="fine opacity-0" tone="stroke-accent" />
      <Txt x={134} y={136} mid bold name="fine fill-accent opacity-0">
        Route: around the mountain
      </Txt>
      <Arrow x={234} y={62} dx={24} name="yes opacity-0" tone="stroke-accent" />
      <Txt x={246} y={34} mid bold size={15} name="yes fill-accent opacity-0">
        yes
      </Txt>
    </Film>
  );
}
