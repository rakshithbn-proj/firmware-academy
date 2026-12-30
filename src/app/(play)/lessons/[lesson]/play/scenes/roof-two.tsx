import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "Take one round of the loop. It calculates twice: one `*` and one `+`. That's **2 FLOPs**.",
  "And it moves three numbers of 4 bytes: it reads `x`, reads `y`, and writes `y`. That's **12 bytes**.",
  "Now for all 67 million rounds. Calculating alone would take **0.007 ms**. The GPU is incredibly good at that.",
  "But all those bytes have to come from the GPU's memory. It moves 1555 GB per second, so that takes **0.52 ms**.",
  "Both happen at the same time, so the **longer one decides**. The calculating part is done at once, and then waits. That's your 1.3 %. The code isn't bad.",
];

const build: Build = (tl) => {
  tl.set(".calc, .move", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".flops", ON, ">0.2");
  tl.addLabel("s1").to(".bytes", ON, ">0.2");
  tl.addLabel("s2").to(".calc-name", ON).to(".calc", { scaleX: 1, duration: 0.2, ease: "none" }).to(".calc-ms", ON);
  tl.addLabel("s3").to(".move-name", ON).to(".move", { scaleX: 1, duration: 1.4, ease: "none" }).to(".move-ms", ON);
  tl.addLabel("s4").to(".decides", ON, ">0.2");
};

/** Lesson film: time to calculate against time to move the bytes. */
export function TwoTimes({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 218" label="One round of the loop on top. Below it two bars: the time to calculate and the time to move the bytes.">
      <Txt x={14} y={28} mono bold size={15}>
        y[i] = a * x[i] + y[i]
      </Txt>
      <Txt x={14} y={54} bold size={14} name="flops fill-accent opacity-0">
        2 FLOPs
      </Txt>
      <Txt x={104} y={54} bold size={14} name="bytes fill-danger opacity-0">
        12 bytes
      </Txt>
      <Txt x={14} y={94} bold name="calc-name opacity-0">
        Calculate
      </Txt>
      <rect x="14" y="102" width="4" height="24" rx="2" className="calc fill-accent" />
      <Txt x={28} y={119} bold name="calc-ms opacity-0">
        0.007 ms
      </Txt>
      <Txt x={14} y={152} bold name="move-name opacity-0">
        Move the bytes
      </Txt>
      <rect x="14" y="160" width="244" height="24" rx="4" className="move fill-danger" />
      <Txt x={266} y={177} bold name="move-ms opacity-0">
        0.52 ms
      </Txt>
      <Txt x={14} y={208} bold name="decides fill-danger opacity-0">
        The memory decides
      </Txt>
    </Film>
  );
}
