import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "`on_message` copies each message into `buf`, a buffer of `0x10` bytes. And in memory, `gain` lives **right behind it**.",
  "The first byte that arrives says how long the message is. This one says `0x0C`. So `0x0C` bytes are copied, and they fit.",
  "This one says `0x14`. The code **believes it**, and starts to copy `0x14` bytes.",
  "After `0x10` bytes, `buf` is full. The copy doesn't know that, and **just goes on**. The last 4 bytes land in `gain`, and they're 0. This is a **buffer overrun**.",
];

/** Four bytes each: four boxes of `buf`, then `gain`. */
const x = (i: number) => 14 + i * 63;

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  const fill = (from: number, to: number) => {
    for (let i = from; i < to; i++) tl.to(`.part${i}`, { opacity: 1, duration: 0.25 }, ">0.15");
  };
  tl.addLabel("s0").to(".ends", on, ">0.3");
  tl.addLabel("s1").to(".short", on);
  fill(0, 3);
  tl.addLabel("s2").to(".short, .part0, .part1, .part2", off).to(".long", on);
  fill(0, 4);
  tl.addLabel("s3").to(".four", off, ">0.3").to(".part4", on).to(".zero", on, "<");
};

/** Lesson film: a message that says it's longer than the buffer runs into gain. */
export function TheNeighbour({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 178" label="Memory: the sixteen bytes of buf, and gain right behind them.">
      <Txt x={14} y={28} name="fill-muted">
        Length the message gives:
      </Txt>
      <Txt x={184} y={28} mono bold size={15} name="short fill-accent opacity-0">
        0x0C
      </Txt>
      <Txt x={184} y={28} mono bold size={15} name="long fill-danger opacity-0">
        0x14
      </Txt>
      <Txt x={14} y={66} bold size={14}>
        buf
      </Txt>
      <Txt x={x(4)} y={66} bold size={14}>
        gain
      </Txt>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={x(i)} y="76" width="59" height="46" rx="6" strokeWidth="2" className={`fill-surface-2 ${i === 4 ? "stroke-accent" : "stroke-muted"}`} />
          <rect x={x(i)} y="76" width="59" height="46" rx="6" className={`part${i} opacity-0 ${i === 4 ? "fill-danger" : "fill-accent-soft"}`} />
          {i < 4 && (
            <Txt x={x(i) + 29.5} y={104} mid name={`part${i} opacity-0`} size={12}>
              4 bytes
            </Txt>
          )}
        </g>
      ))}
      <Txt x={x(4) + 29.5} y={106} mid mono bold size={18} name="four">
        4
      </Txt>
      <Txt x={x(4) + 29.5} y={106} mid mono bold size={18} name="zero fill-bg opacity-0">
        0
      </Txt>
      <g className="ends opacity-0">
        <Txt x={14} y={144} mono size={12} name="fill-muted">
          0x20000100
        </Txt>
        <Txt x={326} y={144} mono size={12} name="fill-muted [text-anchor:end]">
          0x20000110
        </Txt>
        <path d={`M${x(4) - 2} 72 V128`} strokeWidth="2" strokeDasharray="4 3" className="stroke-danger" />
        <Txt x={x(4) - 10} y={164} name="fill-danger [text-anchor:end]" bold>
          buf ends here
        </Txt>
      </g>
    </Film>
  );
}
