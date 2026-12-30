import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "Our `buf` is `0x30` bytes long, and a line is `0x20`. So `buf` fills one line and **half** of the next. In the other half, the compiler put a variable of ours: `count`, the number of messages so far.",
  "A message arrives, and the code runs `count++`. The CPU writes the 6 **only into the cache**. Memory still says 5. It gets the 6 later, when the cache needs the room.",
  "The next message arrives. The code calls `invalidate(buf)`, as it should. But a cache can only throw away **whole lines**.",
  "Both lines are gone, and `count` went with the second one. The 6 was nowhere else.",
  "The CPU reads `count`. There's no copy, so it comes from memory: **5**. Our counter went backwards, and nothing reports an error.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };

  tl.addLabel("s0").from(".mem", { opacity: 0, stagger: 0.3 }).to(".c1, .c2, .five", on);
  tl.addLabel("s1").to(".five", off).to(".six", on).to(".changed", on);
  tl.addLabel("s2").to(".changed", off).to(".call", on).to(".mark", on, ">0.3");
  tl.addLabel("s3").to(".c1, .c2, .six, .mark", { opacity: 0, y: -14, duration: 0.6 }).to(".gone", on);
  tl.addLabel("s4").to(".call, .gone", off).to(".up", on).to(".up", { y: -92, duration: 0.8 }).to(".back", on);
};

/** Lesson film: a counter shares the buffer's last line, and the invalidate throws its newest value away. */
export function CounterGoesBack({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 236" label="Two lines in the cache and the same two lines in memory. The buffer fills the first line and half of the second, and count is in the other half.">
      <Txt x={8} y={22} bold size={14}>
        Cache
      </Txt>
      <Txt x={8} y={128} bold size={14}>
        Memory
      </Txt>
      <Txt x={332} y={22} name="call opacity-0 [text-anchor:end]" mono size={14} bold>
        invalidate(buf)
      </Txt>
      <Empty x={8} />
      <Empty x={176} />
      <Line x={8} y={32} name="c1 opacity-0" />
      <Line x={176} y={32} name="c2 opacity-0" shared />
      <Line x={8} y={138} name="mem" />
      <Line x={176} y={138} name="mem" shared />
      <Txt x={293} y={72} mid mono bold size={15} name="five opacity-0">
        5
      </Txt>
      <Txt x={293} y={72} mid mono bold size={15} name="six fill-accent opacity-0">
        6
      </Txt>
      <Txt x={293} y={178} mid mono bold size={15} name="mem">
        5
      </Txt>
      <Txt x={332} y={100} name="changed fill-accent opacity-0 [text-anchor:end]" bold>
        6 is only here
      </Txt>
      {[8, 176].map((x) => (
        <rect key={x} x={x} y="32" width="156" height="52" rx="8" fill="none" strokeWidth="4" className="mark stroke-danger opacity-0" />
      ))}
      <Txt x={332} y={100} name="gone fill-danger opacity-0 [text-anchor:end]" bold>
        the 6 is gone
      </Txt>
      <g className="up opacity-0">
        <rect x="274" y="162" width="38" height="24" rx="7" className="fill-danger" />
        <Txt x={293} y={179} mid mono bold size={15} name="fill-bg">
          5
        </Txt>
      </g>
      <Txt x={8} y={222} name="back fill-danger opacity-0" size={15} bold>
        count was 6. Now it&apos;s 5.
      </Txt>
    </Film>
  );
}

function Empty({ x }: { x: number }) {
  return <rect x={x} y="32" width="156" height="52" rx="8" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />;
}

/** One line of 0x20 bytes. The shared one is half buffer, half counter. */
function Line({ x, y, name, shared }: { x: number; y: number; name: string; shared?: boolean }) {
  return (
    <g className={name}>
      <rect x={x} y={y} width="156" height="52" rx="8" strokeWidth="2" className="fill-surface-2 stroke-accent" />
      {shared && <path d={`M${x + 78} ${y} v52`} strokeWidth="2" className="stroke-accent" />}
      <Txt x={x + (shared ? 39 : 78)} y={y + 30} mid mono>
        buf
      </Txt>
      {shared && (
        <Txt x={x + 117} y={y + 18} mid mono>
          count
        </Txt>
      )}
    </g>
  );
}
