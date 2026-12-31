import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, ON, Txt } from "./draw";

const CAPTIONS = [
  "Flight control knows the airspeed, and navigation needs it. But no program can read another one's memory. How does the number get across?",
  "Through a **port**: a place that belongs to the system. Flight control writes the airspeed there at the end of its window, at 7 ms. The port always keeps the **newest** value.",
  "Navigation's window starts at 8 ms, and it reads the port at once. The number is **1 ms old**.",
  "The system also says whether the value is still **valid**. For this port, the limit is an age of 15 ms. 1 ms is fine, so navigation uses it.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".both", ON);
  tl.addLabel("s1").to(".port", ON).to(".write", ON).to(".value", ON).to(".at7", ON);
  tl.addLabel("s2").to(".read", ON).to(".at8", ON);
  tl.addLabel("s3").to(".valid", ON, ">0.2");
};

/** Lesson film: a number goes through a port and carries its age with it. */
export function WayOfTheAirspeed({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 158" label="Flight control on the left, navigation on the right, and a port between them.">
      <g className="both opacity-0">
        <Box x={8} y={36} w={82} h={44} tone="soft">
          Flight
        </Box>
        <Box x={250} y={36} w={82} h={44}>
          Nav
        </Box>
      </g>
      <g className="port opacity-0">
        <Box x={130} y={36} w={80} h={44} />
        <Txt x={170} y={28} mid bold>
          Port
        </Txt>
      </g>
      <Arrow x={92} y={58} dx={35} name="write opacity-0" tone="stroke-accent" />
      <Txt x={170} y={63} mid bold mono name="value fill-accent opacity-0">
        120 m/s
      </Txt>
      <Arrow x={212} y={58} dx={35} name="read opacity-0" tone="stroke-accent" />
      <Txt x={49} y={100} mid name="at7 opacity-0">
        writes at 7 ms
      </Txt>
      <Txt x={291} y={100} mid name="at8 opacity-0">
        reads at 8 ms
      </Txt>
      <Txt x={170} y={140} mid bold name="valid fill-accent opacity-0">
        1 ms old, limit 15 ms: valid
      </Txt>
    </Film>
  );
}
