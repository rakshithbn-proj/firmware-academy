import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "The message before this one said `len = 0x0200`. The CPU reads it. The cache has no copy yet, so the line comes up from memory.",
  "The CPU has its answer, and the cache **keeps the copy**. The next read of this line will be fast.",
  "Now the new message arrives. The DMA engine writes it straight into memory: `len` is `0x1000`. **Nobody tells the cache.**",
  "The CPU reads `len` again. The cache has a copy, so it answers at once: `0x0200`. Memory isn't even asked.",
  "So the firmware copies only `0x0200` bytes of the image. Memory was right all the time. The CPU just never looked there.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };

  tl.addLabel("s0").to(".up", on).to(".up", { y: -88, duration: 0.8 }).to(".copy", on).to(".up", off, "<");
  tl.addLabel("s1").to(".up2", on).to(".up2", { y: -70, duration: 0.6 }).to(".got", on).to(".up2", off, "<");
  tl.addLabel("s2").to(".got", off).to(".in", on).to(".in", { x: -112, duration: 0.8 }, ">0.2");
  tl.to(".old", off).to(".in", off, "<").to(".new", on);
  tl.addLabel("s3").to(".up2", { y: 0, duration: 0.01 }).to(".up2", on).to(".up2", { y: -70, duration: 0.6 }).to(".got", on).to(".up2", off, "<");
  tl.to(".stale", on, ">0.2");
  tl.addLabel("s4").to(".result", on);
};

/** Lesson film: the DMA engine changes memory, and the CPU's cache keeps answering with its old copy. */
export function OldAnswer({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 268" label="The CPU on top, its cache below, memory at the bottom and the DMA engine beside it, each with the value of len.">
      <Place y={8} name="CPU" />
      <Place y={78} name="Cache" />
      <Place y={166} name="Memory" />
      <rect x="236" y="166" width="96" height="56" rx="10" strokeWidth="2" className="fill-surface stroke-accent" />
      <Txt x={284} y={190} mid bold>
        DMA
      </Txt>
      <Txt x={284} y={208} mid bold>
        engine
      </Txt>

      <Value y={24} text="0x0200" name="got opacity-0" />
      <Value y={94} text="0x0200" name="copy opacity-0" />
      <Value y={182} text="0x0200" name="old" />
      <Value y={182} text="0x1000" name="new opacity-0" />

      <Chip x={108} y={182} text="0x0200" name="up" />
      <Chip x={108} y={94} text="0x0200" name="up2" />
      <Chip x={240} y={182} text="0x1000" name="in" />

      <Txt x={236} y={102} name="stale fill-danger opacity-0" bold>
        an old copy
      </Txt>
      <Txt x={8} y={252} name="result fill-danger opacity-0" size={15} bold>
        Copied: 0x0200 of 0x1000 bytes
      </Txt>
    </Film>
  );
}

function Place({ y, name }: { y: number; name: string }) {
  return (
    <g>
      <rect x="8" y={y} width="216" height="56" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <Txt x={20} y={y + 33} bold size={14}>
        {name}
      </Txt>
    </g>
  );
}

function Value({ y, text, name }: { y: number; text: string; name: string }) {
  return (
    <Txt x={92} y={y + 17} name={name} mono size={14}>
      len = {text}
    </Txt>
  );
}

function Chip({ x, y, text, name }: { x: number; y: number; text: string; name: string }) {
  return (
    <g className={`${name} opacity-0`}>
      <rect x={x} y={y} width="76" height="26" rx="7" className="fill-accent" />
      <Txt x={x + 38} y={y + 18} mid mono bold name="fill-bg" size={14}>
        {text}
      </Txt>
    </g>
  );
}
