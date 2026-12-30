import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Address, Gate, TableRow } from "./camera-gate";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Go back to the first picture. The camera wrote it through the gate, and it was perfect.",
  "The driver saw: a picture is there. It tidied up and **unmapped** the buffer. So the kernel took the entry **out of the table**.",
  "But nobody had told the camera to stop. It started picture 2, at the same address as before.",
  "The gate finds nothing in the table, and refuses. And that's good: the memory may already belong to **somebody else**.",
];

const build: Build = (tl) => {
  tl.set(".asks, .in, .entry", { opacity: 1 }).addLabel("s0").to(".out", ON, ">0.2").to(".picture", ON, ">0.2");
  tl.addLabel("s1").to(".asks, .in, .out", OFF).to(".entry", OFF, ">0.3").to(".empty", ON);
  tl.addLabel("s2").to(".two, .in", ON, ">0.2");
  tl.addLabel("s3").to(".refused", ON, ">0.2");
};

/** Lesson film: the driver unmaps after the first picture, and the camera goes on. */
export function SecondPicture({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 236" label="The camera, the gate and memory again. The gate's table becomes empty.">
      <Gate />
      <TableRow name="entry opacity-0" />
      <Txt x={170} y={132} mid name="empty fill-muted opacity-0">
        empty
      </Txt>
      <Address name="asks opacity-0">0xFFF00000</Address>
      <Address name="two fill-danger opacity-0">0xFFF00000</Address>
      <Txt x={258} y={212} bold name="refused fill-danger opacity-0">
        refused
      </Txt>
    </Film>
  );
}
