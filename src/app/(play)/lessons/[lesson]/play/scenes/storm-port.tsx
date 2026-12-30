import { Txt } from "./draw";

/** The serial port on top, the main loop and the handler below. A film shows and hides the values and the two lights. */
export function Port() {
  return (
    <g>
      <rect x="8" y="8" width="324" height="92" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <Txt x={20} y={30} bold size={14}>
        Serial port
      </Txt>
      {["data", "status"].map((name, i) => (
        <g key={name}>
          <rect x={20 + i * 104} y="56" width="92" height="34" rx="7" strokeWidth="2" className="fill-surface stroke-muted" />
          <Txt x={66 + i * 104} y={50} mid name="fill-muted">
            {name}
          </Txt>
        </g>
      ))}
      <rect x="228" y="56" width="92" height="34" rx="7" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />
      <g className="asking opacity-0">
        <rect x="228" y="56" width="92" height="34" rx="7" className="fill-danger" />
        <Txt x={274} y={78} mid bold size={14} name="fill-bg">
          asking
        </Txt>
      </g>
      {["Handler", "Main loop"].map((name, i) => (
        <g key={name}>
          <rect x="8" y={118 + i * 50} width="324" height="42" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
          <Txt x={20} y={144 + i * 50} bold size={14}>
            {name}
          </Txt>
        </g>
      ))}
    </g>
  );
}

/** A value in one of the port's two boxes. */
export function InPort({ box, name, children }: { box: "data" | "status"; name: string; children: string }) {
  return (
    <Txt x={box === "data" ? 66 : 170} y={78} mid mono bold size={15} name={name}>
      {children}
    </Txt>
  );
}

/** What the handler (row 0) or the main loop (row 1) is doing. */
export function Doing({ row, name, children }: { row: 0 | 1; name: string; children: string }) {
  return (
    <Txt x={106} y={144 + row * 50} name={name} size={14}>
      {children}
    </Txt>
  );
}
