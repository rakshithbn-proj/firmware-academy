import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Bytes, Places, Remark } from "./packet-places";

const CAPTIONS = [
  "The rule: a buffer belongs to **one side at a time**. The CPU has just written packet 2 into it, so now it's the CPU's.",
  "Before the card may read, the driver hands it over. That's called **map**. The kernel writes the cache to memory, and memory has packet 2.",
  "Now the buffer is the **card's**. The card reads memory, and sends packet 2.",
  "When the card is done, the driver takes the buffer back. That's **unmap**. The CPU may write the next packet.",
];

const build: Build = (tl) => {
  tl.set(".down", { y: -54 }).addLabel("s0").to(".cpu", ON, ">0.2");
  tl.addLabel("s1").to(".down", { opacity: 1, y: 0, duration: 0.8 }, ">0.2").to(".cpu", OFF).to(".card", ON);
  tl.addLabel("s2").to(".sent", ON, ">0.2");
  tl.addLabel("s3").to(".card", OFF, ">0.3").to(".cpu", ON);
};

/** Lesson film: map writes the cache to memory and gives the buffer to the card, unmap takes it back. */
export function HandItOver({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 204" label="The same three places, and below them whose buffer it is.">
      <Places />
      <Bytes place={0} name="up">
        packet 2
      </Bytes>
      <Bytes place={1} name="memory" tone="fill-surface">
        packet 1
      </Bytes>
      <Bytes place={1} name="down opacity-0">
        packet 2
      </Bytes>
      <Bytes place={2} name="sent opacity-0">
        packet 2
      </Bytes>
      <Remark place={2} name="sent" tone="fill-accent">
        sent
      </Remark>
      <Txt x={170} y={192} mid bold size={15} name="cpu fill-accent opacity-0">
        The buffer is the CPU&apos;s
      </Txt>
      <Txt x={170} y={192} mid bold size={15} name="card fill-danger opacity-0">
        The buffer is the card&apos;s
      </Txt>
    </Film>
  );
}
