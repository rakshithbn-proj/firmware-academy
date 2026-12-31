import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "With PREEMPT_RT and the right priorities, the arm runs smoothly for hours. Then it twitches, **just once**. Now it's not the kernel.",
  "Linux keeps a program in memory in small pieces. A piece that hasn't been used for a long time can be **thrown out**, because it's still on the disk.",
  "The loop calls a function it hasn't needed for an hour. Its piece is gone, so Linux has to **read it from the disk**. That takes milliseconds. Even priority 80 can't make a disk faster.",
  "The way out is one call at the start: `mlockall`. It loads everything and **keeps it in memory**. And the loop itself never reads the disk or asks Linux for new memory: both can take long.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".early", { ...ON, stagger: 0.15 }).to(".once", ON, ">0.2");
  tl.addLabel("s1").to(".once", OFF).to(".pieces", { ...ON, stagger: 0.1 }).to(".old", { opacity: 0.15, duration: 0.4 });
  tl.addLabel("s2").to(".disk", ON).to(".waits", ON).to(".old", { opacity: 1, duration: 0.4 });
  tl.addLabel("s3").to(".disk, .waits", OFF).to(".later", { ...ON, stagger: 0.15 }).to(".locked", ON);
};

/** Lesson film: a piece of the program has to come from the disk, and the loop waits for it. */
export function NotInMemory({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 184" label="Three rows, for the control loop, its pieces in memory, and the disk.">
      <Rows names={["Loop", "Memory", "Disk"]} />
      {[0, 1].map((i) => (
        <Piece key={i} row={0} x={84 + i * 40} w={16} name="early" />
      ))}
      <Piece row={0} x={164} w={118} name="once" tone="fill-danger">
        late, once
      </Piece>
      {[0, 1, 2, 3, 4].map((i) => (
        <Piece key={i} row={1} x={84 + i * 48} w={44} name={i === 3 ? "pieces old" : "pieces"} tone={i === 3 ? "fill-text" : "fill-accent"} />
      ))}
      <Piece row={2} x={164} w={118} name="disk" tone="fill-danger">
        reads
      </Piece>
      <Piece row={0} x={164} w={118} name="waits" tone="fill-danger">
        waits
      </Piece>
      {[2, 3, 4, 5].map((i) => (
        <Piece key={i} row={0} x={84 + i * 40} w={16} name="later" />
      ))}
      <Txt x={326} y={174} bold name="locked fill-accent opacity-0 [text-anchor:end]">
        All pieces stay in memory
      </Txt>
    </Film>
  );
}
