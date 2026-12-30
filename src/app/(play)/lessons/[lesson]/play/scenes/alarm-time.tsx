import { Txt } from "./draw";

/** Microseconds to x: 0 to 30 µs across 300 units. */
export const at = (us: number) => 20 + us * 10;

/** The time scale under a film's lanes. */
export function Scale({ y }: { y: number }) {
  return (
    <g>
      <path d={`M20 ${y} h300`} strokeWidth="2" className="stroke-muted" />
      {[0, 5, 10, 15, 20, 25, 30].map((us) => (
        <g key={us}>
          <path d={`M${at(us)} ${y} v5`} strokeWidth="2" className="stroke-muted" />
          <Txt x={at(us)} y={y + 19} mid name="fill-muted" size={12}>
            {us === 30 ? "30 µs" : us}
          </Txt>
        </g>
      ))}
    </g>
  );
}

/** A dark stripe from one moment to another, that a film can grow from its left edge (`scaleX`). */
export function Bar({ from, to, y, name, colour }: { from: number; to: number; y: number; name: string; colour: string }) {
  return <rect x={at(from)} y={y} width={(to - from) * 10} height="26" rx="4" className={`${name} ${colour}`} />;
}

/** The alarm going off: a line down through the lanes with its name on top. */
export function Ring({ us, name, y = 26, to }: { us: number; name: string; y?: number; to: number }) {
  return (
    <g className={`${name} opacity-0`}>
      <path d={`M${at(us)} ${y} V${to}`} strokeWidth="3" strokeDasharray="4 3" className="stroke-danger" />
      <Txt x={at(us)} y={y - 7} mid bold name="fill-danger">
        alarm
      </Txt>
    </g>
  );
}
