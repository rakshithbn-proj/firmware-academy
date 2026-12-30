import { Txt } from "./draw";
import { Piece } from "./touch-lanes";

const X = (ms: number) => 74 + ms * 21;

/** One run on the 12 ms time line, from ms `at` on. */
export function Run({ row, at, ms = 1, name, tone, text }: { row: number; at: number; ms?: number; name: string; tone?: string; text?: string }) {
  return (
    <Piece row={row} x={X(at) + 1} w={ms * 21 - 2} name={name} tone={tone} text={text}>
      {String(ms)}
    </Piece>
  );
}

/** The milliseconds below the rows. */
export function Scale({ y }: { y: number }) {
  return [0, 2, 4, 6, 8, 10, 12].map((ms) => (
    <Txt key={ms} x={X(ms)} y={y} size={12} mid name="fill-muted">
      {ms}
    </Txt>
  ));
}
