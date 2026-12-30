import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "Here's a piece of memory. Each small square is one number, 4 bytes. Eight of them make a **sector**, `0x20` bytes. The memory only hands out whole sectors.",
  "Say 8 threads want 8 numbers that lie **side by side**. They're all in one sector. One trip, and every byte is used.",
  "Our picture looks like this. A pixel has `0x40` bytes, so it fills **two sectors**. Red is only its first number.",
  "Now two threads want two reds. They're in different sectors, so the memory fetches **two whole sectors** for two numbers. The rest is thrown away.",
  "For a whole warp, that's 32 sectors for 32 reds: `0x400` bytes fetched, `0x80` used. **One eighth.**",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".top", ON, ">0.2");
  tl.addLabel("s1").to(".side", ON, ">0.3");
  tl.addLabel("s2").to(".pixels", ON).to(".reds", ON, ">0.3");
  tl.addLabel("s3").to(".fetched", ON, ">0.3");
  tl.addLabel("s4").to(".sum", ON, ">0.2");
};

const SQUARES = Array.from({ length: 32 }, (_, i) => i);
const X = (i: number) => 13 + i * 9.6 + Math.floor(i / 8) * 3;

/** Lesson film: numbers side by side share a sector, the reds of a struct don't. */
export function WholeSectors({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 202" label="Two strips of memory. Each has four sectors of eight numbers.">
      <g className="top opacity-0">
        <Txt x={12} y={22} bold>
          Side by side
        </Txt>
        <Strip y={32} />
      </g>
      <g className="side opacity-0">
        <rect x={X(0) - 3} y="28" width="80" height="28" rx="4" fill="none" strokeWidth="2.5" className="stroke-accent" />
        {SQUARES.slice(0, 8).map((i) => (
          <rect key={i} x={X(i)} y="32" width="7.4" height="20" rx="1.5" className="fill-accent" />
        ))}
        <Txt x={12} y={74} bold name="fill-accent">
          1 sector for 8 numbers
        </Txt>
      </g>
      <g className="pixels opacity-0">
        <Txt x={12} y={110} bold>
          Our picture
        </Txt>
        <Strip y={120} />
        <Txt x={12} y={162} name="fill-muted">
          pixel 0
        </Txt>
        <Txt x={X(16)} y={162} name="fill-muted">
          pixel 1
        </Txt>
      </g>
      <g className="reds opacity-0">
        {[0, 16].map((i) => (
          <rect key={i} x={X(i)} y="120" width="7.4" height="20" rx="1.5" className="fill-danger" />
        ))}
      </g>
      <g className="fetched opacity-0">
        {[0, 16].map((i) => (
          <rect key={i} x={X(i) - 3} y="116" width="80" height="28" rx="4" fill="none" strokeWidth="2.5" className="stroke-danger" />
        ))}
      </g>
      <Txt x={12} y={190} bold name="sum fill-danger opacity-0">
        32 sectors for 32 reds
      </Txt>
    </Film>
  );
}

function Strip({ y }: { y: number }) {
  return SQUARES.map((i) => <rect key={i} x={X(i)} y={y} width="7.4" height="20" rx="1.5" className="fill-surface-2 stroke-muted" />);
}
