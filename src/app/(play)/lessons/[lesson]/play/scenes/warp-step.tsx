import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "Here's one warp: 32 threads, and each has its own pixel. The GPU gives **one instruction to all 32** at once. The first one is: read your pixel.",
  "Now comes the `if`. Every second thread has to go one way, and the others go the other way. But the warp can only do **one instruction at a time**.",
  "So first, the threads for brighter pixels work. The other 16 are switched off, and **wait**.",
  "Then it's the other way round. The warp has gone through **both ways**, one after the other, and each time half of it did nothing. That's why the filter takes twice as long.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".all", ON, ">0.2");
  tl.addLabel("s1").to(".if", ON, ">0.2");
  tl.addLabel("s2").to(".bright", ON, ">0.2");
  tl.addLabel("s3").to(".dark", ON, ">0.2");
};

const all = () => true;
const even = (i: number) => i % 2 === 0;

/** Lesson film: 32 threads read together, then take the two sides of an if in two turns. */
export function AllInStep({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Three rows of 32 small bars, one bar for each thread of the warp. Time runs down.">
      <Turn y={16} name="all" lit={all} says="All read their pixel" />
      <Txt x={14} y={86} name="if fill-accent opacity-0" size={14} bold>
        if: every second one brighter
      </Txt>
      <Turn y={102} name="bright" lit={even} says="Brighter: 16 work, 16 wait" />
      <Turn y={156} name="dark" lit={(i) => !even(i)} says="Darker: the other 16" />
    </Film>
  );
}

function Turn({ y, name, lit, says }: { y: number; name: string; lit: (i: number) => boolean; says: string }) {
  return (
    <g className={`${name} opacity-0`}>
      <Txt x={14} y={y + 8} bold>
        {says}
      </Txt>
      {Array.from({ length: 32 }, (_, i) => (
        <rect key={i} x={14 + i * 9.8} y={y + 16} width="7.4" height="20" rx="2" className={lit(i) ? "fill-accent" : "fill-surface-2 stroke-border"} />
      ))}
    </g>
  );
}
