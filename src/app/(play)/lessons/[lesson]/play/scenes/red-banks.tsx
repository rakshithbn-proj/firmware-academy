import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "You load a block of 32 rows with 32 reds each. Shared memory has 32 **banks**, and each bank hands out **one number per turn**. (The picture shows 8 banks and 4 rows.)",
  "A warp reads one **row**. Its 32 numbers are in 32 different banks, so it gets them all in **one turn**.",
  "Now it reads one **column**. The next number down is exactly 32 further on. That's the **same bank** again! So it takes **32 turns**.",
  "The way out: make every row one longer, 33 instead of 32. The extra place stays **empty** (dashed). It pushes the next row on by one, so each row starts one bank further. The column is spread over all banks: **one turn**.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".grid", ON, ">0.2");
  tl.addLabel("s1").to(".row", ON, ">0.2").to(".turn-row", ON);
  tl.addLabel("s2").to(".row, .turn-row", OFF).to(".same", ON, ">0.2").to(".turn-same", ON);
  tl.addLabel("s3").to(".same, .turn-same", OFF).to(".spread", ON, ">0.2").to(".turn-spread", ON);
};

const BANKS = [0, 1, 2, 3, 4, 5, 6, 7];
const X = (bank: number) => 14 + bank * 39.4;
const Y = (row: number) => 42 + row * 30;

/** Lesson film: a column sits in one bank, until the rows are one place longer. */
export function OneBank({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="Banks from left to right, rows of the block from top to bottom.">
      <g className="grid opacity-0">
        {BANKS.map((b) => (
          <g key={b}>
            <Txt x={X(b) + 17} y={30} mid size={12} name="fill-muted">
              {`${b}`}
            </Txt>
            {[0, 1, 2, 3].map((r) => (
              <rect key={r} x={X(b)} y={Y(r)} width="34" height="24" rx="4" className="fill-surface-2 stroke-border" />
            ))}
          </g>
        ))}
        <Txt x={14} y={14} size={12} name="fill-muted">
          Bank
        </Txt>
      </g>
      {BANKS.map((b) => (
        <rect key={b} x={X(b)} y={Y(0)} width="34" height="24" rx="4" className="row fill-accent opacity-0" />
      ))}
      {[0, 1, 2, 3].map((r) => (
        <g key={r}>
          <rect x={X(2)} y={Y(r)} width="34" height="24" rx="4" className="same fill-danger opacity-0" />
          {r > 0 && <rect x={X(r - 1) + 1} y={Y(r) + 1} width="32" height="22" rx="4" strokeWidth="2" strokeDasharray="4 3" className="spread fill-surface stroke-muted opacity-0" />}
          <rect x={X(2 + r)} y={Y(r)} width="34" height="24" rx="4" className="spread fill-accent opacity-0" />
        </g>
      ))}
      <Txt x={326} y={184} bold size={14} name="turn-row fill-accent opacity-0 [text-anchor:end]">
        A row: 1 turn
      </Txt>
      <Txt x={326} y={184} bold size={14} name="turn-same fill-danger opacity-0 [text-anchor:end]">
        A column: 32 turns
      </Txt>
      <Txt x={326} y={184} bold size={14} name="turn-spread fill-accent opacity-0 [text-anchor:end]">
        A column: 1 turn
      </Txt>
    </Film>
  );
}
