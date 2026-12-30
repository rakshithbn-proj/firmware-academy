import { Txt } from "./draw";

/** Linux and the secure service on top, normal and secure memory below. 340 wide, 200 high. */
export function WorldMap() {
  return (
    <g>
      {["Linux", "Secure service"].map((name, i) => (
        <g key={name}>
          <rect x={8 + i * 176} y="8" width="148" height="44" rx="10" strokeWidth="2" className={i ? "fill-surface stroke-accent" : "fill-surface-2 stroke-muted"} />
          <Txt x={82 + i * 176} y={35} mid bold size={14}>
            {name}
          </Txt>
        </g>
      ))}
      {["Normal memory", "Secure memory"].map((name, i) => (
        <g key={name}>
          <rect x={8 + i * 176} y="112" width="148" height="80" rx="10" strokeWidth="2" className={i ? "fill-surface stroke-accent" : "fill-surface-2 stroke-muted"} />
          <Txt x={82 + i * 176} y={131} mid name="fill-muted">
            {name}
          </Txt>
        </g>
      ))}
    </g>
  );
}

/** A dot that a film sends from one place to another. It starts at (x, y). */
export function Dot({ x, y, name }: { x: number; y: number; name: string }) {
  return <circle cx={x} cy={y} r="9" className={`${name} opacity-0`} />;
}

/** The secret key in secure memory. */
export function Key({ name = "" }: { name?: string }) {
  return (
    <g className={name}>
      <Txt x={258} y={157} mid bold size={14}>
        secret key
      </Txt>
      <Txt x={258} y={178} mid mono>
        0xFE000000
      </Txt>
    </g>
  );
}
