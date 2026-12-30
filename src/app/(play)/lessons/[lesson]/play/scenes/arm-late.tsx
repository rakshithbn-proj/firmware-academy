import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The loop asks Linux: wake me every 1 ms. It works for a moment, and sleeps again. Usually it's woken about 60 µs late. **That's fine.**",
  "Now the kernel itself has something to do, for the network, say. In normal Linux, parts of the kernel **can't be interrupted**. Usually they're short.",
  "This time it takes over 3 ms. The loop has the highest priority of all programs, but that doesn't help: the **kernel** has to finish first. Three steps are missing, and the arm twitches.",
];
const X = (ms: number) => 78 + ms * 41;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".step", { ...ON, stagger: 0.15 }).to(".fine", ON);
  tl.addLabel("s1").to(".short", ON, ">0.2");
  tl.addLabel("s2").to(".short, .fine, .gone", OFF).to(".long", ON).to(".missing", ON).to(".twitch", ON);
};

/** Lesson film: a long piece of the kernel that can't be interrupted makes the loop late. */
export function NearlyAlways({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 158" label="Two rows, for the control loop and the kernel. Time runs to the right, six milliseconds.">
      <Rows names={["Loop", "Kernel"]} />
      {[0, 1, 2, 3, 4, 5].map((ms) => (
        <g key={ms}>
          <Piece row={0} x={X(ms) + 2} w={14} name={ms > 0 && ms < 4 ? "step gone" : "step"} />
          <Txt x={X(ms)} y={122} size={12} mid name="fill-muted">
            {ms}
          </Txt>
        </g>
      ))}
      <Piece row={1} x={X(1) + 20} w={14} name="short" tone="fill-text" />
      <Piece row={1} x={X(0) + 20} w={142} name="long" tone="fill-danger">
        over 3 ms
      </Piece>
      <Piece row={0} x={X(1)} w={118} name="missing" tone="fill-danger">
        waits
      </Piece>
      <Txt x={326} y={148} bold name="fine fill-accent opacity-0 [text-anchor:end]">
        On time
      </Txt>
      <Txt x={326} y={148} bold name="twitch fill-danger opacity-0 [text-anchor:end]">
        The arm twitches
      </Txt>
    </Film>
  );
}
