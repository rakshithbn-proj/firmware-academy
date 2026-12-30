import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Flight after flight, the computer works, and the **comparator** watches. If the computer goes wrong, the comparator stops it. Two faults would have to come together.",
  "In flight 3, the comparator breaks. **Nothing happens.** The computer is right, so there's nothing to stop. Nobody notices, and the plane flies on and on.",
  "Much later the computer goes wrong. Now nobody stops it. The two faults didn't come at the same time. The first one was just **waiting**.",
  "If the comparator is **tested** before each flight, its fault is found before flight 4. Then both would have to break in the same flight, and that hardly ever happens.",
];
const X = (flight: number) => 92 + flight * 34;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".c-ok", { ...ON, stagger: 0.08 }).to(".w-ok", { ...ON, stagger: 0.08 }, "<");
  tl.addLabel("s1").to(".w-late", OFF).to(".w-dead", { ...ON, stagger: 0.12 }).to(".silent", ON);
  tl.addLabel("s2").to(".c-last, .silent", OFF).to(".c-bad", ON).to(".crash", ON);
  tl.addLabel("s3").to(".c-bad, .crash, .w-after", OFF).to(".c-last", ON).to(".w-new", { ...ON, stagger: 0.1 }).to(".found", ON);
};

/** Lesson film: a broken comparator goes unnoticed until it's needed. */
export function NobodySees({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 160" label="Two rows, for the computer and the comparator, over seven flights.">
      <Rows names={["Computer", "Compar."]} />
      {[0, 1, 2, 3, 4, 5, 6].map((f) => (
        <g key={f}>
          <Piece row={0} x={X(f)} w={30} name={f === 6 ? "c-ok c-last" : "c-ok"} />
          <Piece row={1} x={X(f)} w={30} name={f > 1 ? "w-ok w-late" : "w-ok"} />
          {f > 1 && <Piece row={1} x={X(f)} w={30} name={f > 2 ? "w-dead w-after" : "w-dead"} tone="fill-danger" />}
          {f > 2 && <Piece row={1} x={X(f)} w={30} name="w-new" />}
          <Txt x={X(f) + 15} y={122} size={12} mid name="fill-muted">
            {String(f + 1)}
          </Txt>
        </g>
      ))}
      <Piece row={0} x={X(6)} w={30} name="c-bad" tone="fill-danger" />
      <Txt x={326} y={150} bold name="silent opacity-0 [text-anchor:end]">
        Nobody notices
      </Txt>
      <Txt x={326} y={150} bold name="crash fill-danger opacity-0 [text-anchor:end]">
        Nobody stops it
      </Txt>
      <Txt x={326} y={150} bold name="found fill-accent opacity-0 [text-anchor:end]">
        Found and repaired before flight 4
      </Txt>
    </Film>
  );
}
