import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Bytes, Places, Remark } from "./packet-places";

const CAPTIONS = [
  "Now the other way: the card **receives** packets and writes them into `buf`. Mapping takes time, so the driver maps the buffer once and leaves it mapped.",
  "Packet A arrives. The CPU reads it from memory. As always, its cache **keeps a copy**.",
  "Packet B arrives in the same buffer. The card writes it into memory. The CPU's cache isn't told, and still has A.",
  "The CPU reads the buffer, and gets **packet A** again. From its own cache.",
  "So the driver has to say when the buffer changes sides, even if it stays mapped. That's a **sync**. There's one for the CPU and one for the device, the card. The one **for the CPU** throws the old copy away, and the CPU reads packet B.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".mapped", ON, ">0.2");
  tl.addLabel("s1").to(".a-card", ON).to(".a-memory", ON, ">0.2").to(".a-cache", ON, ">0.3");
  tl.addLabel("s2").to(".a-card", OFF).to(".b-card", ON).to(".a-memory", OFF, ">0.2").to(".b-memory", ON);
  tl.addLabel("s3").to(".reads-a", ON, ">0.2");
  tl.addLabel("s4").to(".reads-a, .a-cache, .mapped", OFF).to(".sync", ON).to(".b-cache", ON, ">0.3").to(".reads-b", ON);
};

/** Lesson film: a buffer that stays mapped, and a copy that stays old until the driver syncs. */
export function TakeItBack({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 204" label="The CPU's cache, memory and the card. Packets go from the card into memory.">
      <Places />
      <Bytes place={0} name="a-cache opacity-0" tone="fill-surface">
        packet A
      </Bytes>
      <Bytes place={1} name="a-memory opacity-0" tone="fill-surface">
        packet A
      </Bytes>
      <Bytes place={2} name="a-card opacity-0" tone="fill-surface">
        packet A
      </Bytes>
      <Bytes place={2} name="b-card opacity-0">
        packet B
      </Bytes>
      <Bytes place={1} name="b-memory opacity-0">
        packet B
      </Bytes>
      <Bytes place={0} name="b-cache opacity-0">
        packet B
      </Bytes>
      <Remark place={0} name="reads-a" tone="fill-danger">
        reads A
      </Remark>
      <Remark place={0} name="reads-b" tone="fill-accent">
        reads B
      </Remark>
      <Txt x={170} y={192} mid bold size={14} name="mapped fill-muted opacity-0">
        Stays mapped
      </Txt>
      <Txt x={170} y={192} mid bold size={14} name="sync fill-accent opacity-0">
        Sync for the CPU
      </Txt>
    </Film>
  );
}
