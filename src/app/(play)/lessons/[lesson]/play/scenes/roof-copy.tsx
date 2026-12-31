import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "The kernel now takes about as long as you worked out: half a millisecond. But the whole program takes **33 ms**. Where's the rest?",
  "The lists `x` and `y` are in the computer's normal memory. The GPU has its **own** memory. So first, everything has to go through the cable between them, **PCIe**.",
  "In practice, that moves about 25 GB per second. The GPU's own memory is 60 times faster. So copying the lists in takes **21.5 ms**.",
  "Afterwards, the result `y` has to go back: another **10.7 ms**. The copy in alone takes **40 times longer** than the kernel. For one small loop, moving to the GPU isn't worth it.",
];

const build: Build = (tl) => {
  tl.set(".copy, .out", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".kernel", ON, ">0.2");
  tl.addLabel("s1").to(".cable", ON, ">0.2");
  tl.addLabel("s2").to(".copy-name", ON).to(".copy", { scaleX: 1, duration: 1.6, ease: "none" }).to(".copy-ms", ON);
  tl.addLabel("s3").to(".out-name", ON).to(".out", { scaleX: 1, duration: 0.8, ease: "none" }).to(".out-ms", ON).to(".times", ON, ">0.2");
};

/** Lesson film: the copy to the GPU takes far longer than the kernel. */
export function LongWayIn({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 254" label="The computer's memory and the GPU's memory with a cable between them. Below, bars for the kernel and the two copies.">
      <g className="cable opacity-0">
        <rect x="14" y="14" width="106" height="44" rx="8" strokeWidth="2" className="fill-surface-2 stroke-muted" />
        <Txt x={67} y={33} mid bold>
          Computer
        </Txt>
        <Txt x={67} y={49} mid size={12} name="fill-muted">
          x and y
        </Txt>
        <path d="M122 36 H214 m-8 -6 l8 6 l-8 6" fill="none" strokeWidth="2.5" className="stroke-danger" />
        <Txt x={168} y={28} mid bold name="fill-danger">
          PCIe
        </Txt>
        <rect x="220" y="14" width="106" height="44" rx="8" strokeWidth="2" className="fill-accent-soft stroke-accent" />
        <Txt x={273} y={41} mid bold>
          GPU
        </Txt>
      </g>
      <g className="kernel opacity-0">
        <Txt x={14} y={92} bold>
          Kernel
        </Txt>
        <rect x="14" y="100" width="6" height="24" rx="2" className="fill-accent" />
        <Txt x={30} y={117} bold>
          0.5 ms
        </Txt>
      </g>
      <Txt x={14} y={150} bold name="copy-name opacity-0">
        Copy in
      </Txt>
      <rect x="14" y="158" width="244" height="24" rx="4" className="copy fill-danger" />
      <Txt x={266} y={175} bold name="copy-ms opacity-0">
        21.5 ms
      </Txt>
      <Txt x={14} y={200} bold name="out-name opacity-0">
        Copy out
      </Txt>
      <rect x="14" y="208" width="121" height="24" rx="4" className="out fill-danger" />
      <Txt x={143} y={225} bold name="out-ms opacity-0">
        10.7 ms
      </Txt>
      <Txt x={326} y={225} bold name="times [text-anchor:end] fill-danger opacity-0">
        33 ms in all
      </Txt>
    </Film>
  );
}
