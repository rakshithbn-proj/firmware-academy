import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { CacheLine, Cores } from "./sharing-cores";

const CAPTIONS = [
  "The compiler put `b` right after `a`. So both counters are in **one line**. Core 0 has it in its cache and adds to `a`.",
  "Now core 1 wants to add to `b`. To write, it needs the only copy of the line. So core 0 has to **give it up**, and the line moves over.",
  "Core 0 wants to add to `a` again. It has no copy any more, so the line moves **back**.",
  "And so on, for every single add. The threads never touch the same counter, but they fight over the same **line**.",
  "Adding inside your own cache is quick. Waiting for the other core's line takes many times longer. This is called **false sharing**: the data isn't shared, only the line is.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  const move = (to: 0 | 1, n: number) => {
    tl.to(`.n${n - 1}`, { opacity: 0, duration: 0.2 }, ">0.3").to(".line", { x: to * 168, duration: 0.6 }, "<").to(`.n${n}`, { opacity: 1, duration: 0.2 });
    tl.to(to ? ".plus1" : ".plus0", { opacity: 1, duration: 0.2 }).to(to ? ".plus1" : ".plus0", { opacity: 0, duration: 0.2 }, ">0.3");
  };

  tl.addLabel("s0").from(".line", { opacity: 0 }).to(".plus0", on, ">0.3").to(".plus0", off, ">0.4");
  tl.addLabel("s1").to(".want1", on);
  move(1, 1);
  tl.to(".want1", off);
  tl.addLabel("s2").to(".want0", on);
  move(0, 2);
  tl.to(".want0", off);
  tl.addLabel("s3");
  move(1, 3);
  move(0, 4);
  move(1, 5);
  tl.addLabel("s4").to(".cost", on);
};

/** Lesson film: two counters in one line, and the line travels between two cores on every add. */
export function LineBounces({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 222" label="Two cores, each with a cache. One cache line with both counters moves between them.">
      <Cores />
      {[0, 1].map((core) => (
        <g key={core}>
          <Txt x={20 + core * 168} y={72} name={`want${core} fill-danger opacity-0`} bold>
            needs the line
          </Txt>
          <Txt x={152 + core * 168} y={30} name={`plus${core} fill-accent opacity-0 [text-anchor:end]`} bold size={15}>
            {core ? "b + 1" : "a + 1"}
          </Txt>
        </g>
      ))}
      <CacheLine name="line" left="a" right="b" />
      <Txt x={8} y={180} size={15}>
        The line has moved:
      </Txt>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <Txt key={n} x={158} y={180} name={`n${n} ${n ? "opacity-0" : ""}`} size={15} bold>
          {n === 1 ? "1 time" : `${n} times`}
        </Txt>
      ))}
      <Txt x={8} y={208} name="cost fill-danger opacity-0" size={15} bold>
        2.92 s instead of 0.24 s
      </Txt>
    </Film>
  );
}
