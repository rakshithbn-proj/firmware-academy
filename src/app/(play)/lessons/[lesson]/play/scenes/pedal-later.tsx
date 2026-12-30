import { FIRST, LATER, longest } from "@/lib/play/pedal-model";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "A year later. The processor is too busy, so the calculation now runs every **20 ms**, not every 10. A small change, and everything still works.",
  "There are too many messages on the line. So the second one is only sent every **20 ms**, not every 5. Also a small change.",
  "The calculation learns something new. It needs **8 ms** now, not 4. No problem, says the test.",
  "And nobody has **added it up** again: 59 ms. The tests still pass nearly always, because it takes bad luck at all five stages.",
];
const NAMES = ["sensor", "message", "calculation", "message", "motor"];
const Y = (i: number) => 52 + i * 25;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".table", ON).to(".old0", OFF).to(".new0", ON);
  tl.addLabel("s1").to(".old1", OFF).to(".new1", ON);
  tl.addLabel("s2").to(".old2", OFF).to(".new2", ON);
  tl.addLabel("s3").to(".sums", { ...ON, stagger: 0.15 }).to(".total", ON);
};

/** A number that changes in the film: the old one, and the new one in a red box. */
function Changed({ n, x, y, was, is }: { n: number; x: number; y: number; was: number; is: number }) {
  return (
    <>
      <Txt x={x} y={y} mid name={`old${n}`}>
        {String(was)}
      </Txt>
      <g className={`new${n} opacity-0`}>
        <rect x={x - 20} y={y - 16} width="40" height="22" rx="5" className="fill-danger" />
        <Txt x={x} y={y} mid bold name="fill-bg">
          {String(is)}
        </Txt>
      </g>
    </>
  );
}

/** Lesson film: three small changes, and the sum nobody made. */
export function ThreeSmallChanges({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="A table of the five stages with period and work. Three numbers change, then the sums appear.">
      <g className="table opacity-0">
        <Txt x={16} y={26} bold>
          Stage
        </Txt>
        <Txt x={160} y={26} mid bold>
          Period
        </Txt>
        <Txt x={228} y={26} mid bold>
          Work
        </Txt>
        <path d="M12 34 H328" strokeWidth="2" className="stroke-muted" />
        {NAMES.map((n, i) => (
          <g key={i}>
            <Txt x={16} y={Y(i)}>
              {n}
            </Txt>
            {i === 2 || i === 3 ? (
              <Changed n={i - 2} x={160} y={Y(i)} was={FIRST[i].every} is={LATER[i].every} />
            ) : (
              <Txt x={160} y={Y(i)} mid>
                {String(FIRST[i].every)}
              </Txt>
            )}
            {i === 2 ? (
              <Changed n={2} x={228} y={Y(i)} was={FIRST[i].work} is={LATER[i].work} />
            ) : (
              <Txt x={228} y={Y(i)} mid>
                {String(FIRST[i].work)}
              </Txt>
            )}
          </g>
        ))}
      </g>
      {LATER.map((s, i) => (
        <Txt key={i} x={320} y={Y(i)} bold name="sums opacity-0 [text-anchor:end]">
          {String(s.every + s.work)}
        </Txt>
      ))}
      <g className="total opacity-0">
        <path d="M12 164 H328" strokeWidth="2" className="stroke-muted" />
        <Txt x={16} y={190} bold size={15}>
          Longest way
        </Txt>
        <Txt x={320} y={190} bold size={15} name="fill-danger [text-anchor:end]">
          {`${longest(LATER)} of 50 ms`}
        </Txt>
      </g>
    </Film>
  );
}
