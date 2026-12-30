import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { CacheLine, Cores } from "./sharing-cores";

const CAPTIONS = [
  "`b` has its own line now, so we leave it out of the picture. But there's a new variable, `stop`. The threads work until somebody sets it to 1. The compiler put it **next to** `a`.",
  "Before each add, core 1 **reads** `stop`. For reading, two cores can have a copy of the line at the same time.",
  "Now core 0 adds 1 to `a`. To write, it needs the only copy. So core 1's copy is **dropped**.",
  "Core 1 checks `stop` again. Its copy is gone, so it has to **fetch the line** again. And that's what happens at every check.",
  "`stop` was 0 all the time, and core 1 never wrote to this line. It's slow because of the **neighbour**.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };

  tl.set(".copy", { x: 168, opacity: 0 }).addLabel("s0").from(".line", { opacity: 0 });
  tl.addLabel("s1").to(".reads", on).set(".copy", { x: 0 }).to(".copy", { opacity: 1, duration: 0.1 }).to(".copy", { x: 168, duration: 0.7 }).to(".sees", on);
  tl.addLabel("s2").to(".reads, .sees", off).to(".adds", on).to(".copy", { opacity: 0, y: 16, duration: 0.5 }, ">0.4").to(".dropped", on);
  tl.addLabel("s3").to(".adds, .dropped", off).to(".reads", on).to(".fetch", on, ">0.2").set(".copy", { x: 0, y: 0 });
  tl.to(".copy", { opacity: 1, duration: 0.1 }).to(".copy", { x: 168, duration: 0.7 }).to(".sees", on);
  tl.addLabel("s4").to(".fetch", off).to(".end", on);
};

/** Lesson film: a flag that's only read loses its copy each time its neighbour is written. */
export function StopFlag({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 192" label="Two cores. Core 0 writes a. Core 1 only reads stop, which is in the same line.">
      <Cores />
      <Txt x={188} y={72} name="reads fill-accent opacity-0" bold>
        reads stop
      </Txt>
      <Txt x={20} y={72} name="adds fill-accent opacity-0" bold>
        a + 1
      </Txt>
      <CacheLine name="line" left="a" right="stop" />
      <CacheLine name="copy" left="a" right="stop" />
      <Txt x={254} y={116} mid name="dropped fill-danger opacity-0" bold>
        no copy
      </Txt>
      <Txt x={8} y={178} name="sees opacity-0" size={15}>
        Core 1 sees stop = 0.
      </Txt>
      <Txt x={176} y={178} name="fetch fill-danger opacity-0" size={15} bold>
        It had to wait.
      </Txt>
      <Txt x={176} y={178} name="end fill-danger opacity-0" size={15} bold>
        Still 0, still slow.
      </Txt>
    </Film>
  );
}
