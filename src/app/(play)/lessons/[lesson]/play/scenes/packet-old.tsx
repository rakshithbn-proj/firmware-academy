import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON } from "./draw";
import { Bytes, Places, Remark } from "./packet-places";

const CAPTIONS = [
  "`buf` still holds packet 1, which was sent long ago. Now the CPU writes **packet 2** into it.",
  "The CPU's writes go into its **cache** first, because that's fast. They get to memory some time later. At this moment, memory still has packet 1.",
  "The driver tells the card: send it. The card reads **memory**. It can't see the CPU's cache. So it sends packet 1 again.",
  "On your PC this never happened. There, the hardware lets the card see what's in the cache. Many **Arm boards don't**. There, the driver has to take care of it.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".new", ON, ">0.4");
  tl.addLabel("s1").to(".still", ON, ">0.2");
  tl.addLabel("s2").to(".sent", ON, ">0.2").to(".old", ON);
  tl.addLabel("s3").to(".old, .sent", OFF).to(".pc", ON).to(".good", ON, "<");
};

/** Lesson film: the new packet is still in the cache when the card reads memory. */
export function NotThereYet({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 170" label="Three places, from top to bottom: the CPU's cache, memory and the card.">
      <Places />
      <Bytes place={0} name="new opacity-0">
        packet 2
      </Bytes>
      <Bytes place={1} name="memory" tone="fill-surface">
        packet 1
      </Bytes>
      <Remark place={1} name="still" tone="fill-danger">
        still old
      </Remark>
      <Bytes place={2} name="sent opacity-0" tone="fill-danger">
        packet 1
      </Bytes>
      <Remark place={2} name="old" tone="fill-danger">
        sent again
      </Remark>
      <Bytes place={2} name="pc opacity-0">
        packet 2
      </Bytes>
      <Remark place={2} name="good" tone="fill-accent">
        on your PC
      </Remark>
    </Film>
  );
}
