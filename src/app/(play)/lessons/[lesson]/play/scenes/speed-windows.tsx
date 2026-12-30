import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Three programs on one computer. Flight control must never fail. Maintenance only collects data, and is tested far less. A fault in it must not harm the others.",
  "So a table gives each one fixed **windows** in a frame of 40 ms. Flight control has two of 8 ms, navigation one of 10, maintenance one of 4. Then the frame starts again.",
  "Now maintenance hangs in an endless loop. At the end of its window, the system **takes the processor away**, whatever it's doing. It only wastes its own time.",
  "It's the same with memory: each program can only touch **its own**. That's the idea of a **partition**. The others don't even notice the fault.",
  "Is the time enough? Navigation needs 8 ms in every 40, and gets 10. Flight control needs 6 ms in **every 20**, so you check each half of the frame by itself: 8 on the left, 8 on the right.",
];
const X = (ms: number) => 80 + ms * 6.1;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".names", ON, ">0.2");
  tl.addLabel("s1").to(".win", { ...ON, stagger: 0.35 }).to(".frame", ON);
  tl.addLabel("s2").to(".maint", OFF).to(".hangs", ON).to(".edge", ON, ">0.2").to(".cut", ON);
  tl.addLabel("s3").to(".cut", OFF).to(".safe", ON);
  tl.addLabel("s4").to(".safe, .hangs, .edge", OFF).to(".maint", ON).to(".half", ON);
};

/** Lesson film: fixed windows keep a program that hangs away from the others. */
export function EveryoneAWindow({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="Three rows, for flight control, navigation and maintenance. Time runs from 0 to 40 milliseconds.">
      <Rows names={["Flight", "Nav", "Maint."]} />
      <g className="names opacity-0">
        {[0, 10, 20, 30, 40].map((ms) => (
          <Txt key={ms} x={X(ms)} y={170} size={12} mid name="fill-muted">
            {ms}
          </Txt>
        ))}
      </g>
      <Piece row={0} x={X(0)} w={48} name="win">
        8 ms
      </Piece>
      <Piece row={1} x={X(8)} w={60} name="win" tone="fill-text">
        10 ms
      </Piece>
      <Piece row={0} x={X(20)} w={48} name="win">
        8 ms
      </Piece>
      <Piece row={2} x={X(28)} w={24} name="win maint" tone="fill-text">
        4
      </Piece>
      <Piece row={2} x={X(28)} w={24} name="hangs" tone="fill-danger">
        !
      </Piece>
      <path d={`M${X(20) - 1} 8 v148`} strokeWidth="2.5" strokeDasharray="5 4" className="half stroke-text opacity-0" />
      <Txt x={326} y={194} bold name="half fill-accent opacity-0 [text-anchor:end]">
        Each half by itself
      </Txt>
      <path d="M276 106 v50" strokeWidth="3" className="edge stroke-text opacity-0" />
      <Txt x={326} y={194} bold name="cut opacity-0 [text-anchor:end]">
        Taken away at 32 ms
      </Txt>
      <Txt x={326} y={194} bold name="safe fill-accent opacity-0 [text-anchor:end]">
        Own time, own memory
      </Txt>
    </Film>
  );
}
