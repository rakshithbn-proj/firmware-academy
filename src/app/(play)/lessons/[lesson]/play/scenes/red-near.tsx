import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "How long does one number take? From the GPU's big memory, about **500 clocks**, the ticks of the GPU. That's far away.",
  "Each **core**, a part of the GPU that runs warps, has a small memory of its own: the **shared memory**. From there it takes about **30 clocks**.",
  "So if your program needs the same numbers several times, it loads a block of them **once**, puts it into shared memory, and works there.",
];

const build: Build = (tl) => {
  tl.set(".far, .near", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".far", { scaleX: 1, duration: 1.4, ease: "none" }, ">0.2").to(".far-says", ON);
  tl.addLabel("s1").to(".near-name", ON).to(".near", { scaleX: 1, duration: 0.2, ease: "none" }).to(".near-says", ON);
  tl.addLabel("s2").to(".plan", ON, ">0.2");
};

/** Lesson film: the GPU's big memory is slow, and each core's shared memory is near. */
export function NearerPlace({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 176" label="Two bars for the time one number takes: a long one for the GPU's memory, a short one for shared memory.">
      <Txt x={14} y={26} bold size={14}>
        GPU memory
      </Txt>
      <rect x="14" y="36" width="230" height="26" rx="5" className="far fill-danger" />
      <Txt x={252} y={54} bold name="far-says opacity-0">
        500 clocks
      </Txt>
      <g className="near-name opacity-0">
        <Txt x={14} y={94} bold size={14}>
          Shared memory
        </Txt>
      </g>
      <rect x="14" y="104" width="14" height="26" rx="4" className="near fill-accent" />
      <Txt x={38} y={122} bold name="near-says opacity-0">
        30 clocks
      </Txt>
      <Txt x={14} y={162} bold size={14} name="plan fill-accent opacity-0">
        Load a block once, use it many times
      </Txt>
    </Film>
  );
}
