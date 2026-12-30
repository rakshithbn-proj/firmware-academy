import { Txt } from "./draw";

/** Rows of a time line, one per thing that can run on the processor. */
export function Rows({ names }: { names: string[] }) {
  return names.map((name, i) => (
    <g key={name}>
      <rect x="8" y={8 + i * 48} width="324" height="42" rx="8" className="fill-surface-2" />
      <Txt x={18} y={34 + i * 48} bold>
        {name}
      </Txt>
    </g>
  ));
}

/** One piece of running (or waiting) in a row, from x to x + w. */
export function Piece({ row, x, w, name, tone = "fill-accent", text = "fill-bg", children }: { row: number; x: number; w: number; name: string; tone?: string; text?: string; children?: string }) {
  return (
    <g className={`${name} opacity-0`}>
      <rect x={x} y={14 + row * 48} width={w} height="30" rx="5" className={tone} />
      {children && (
        <Txt x={x + w / 2} y={34 + row * 48} mid bold name={text}>
          {children}
        </Txt>
      )}
    </g>
  );
}
