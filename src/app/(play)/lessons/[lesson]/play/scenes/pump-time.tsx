import { Txt } from "./draw";

/** Milliseconds to x: 0 to 6 ms across 300 units. */
export const at = (ms: number) => 20 + ms * 50;

/** The program's lane on top, the sensor's below, and the time scale. */
export function Lanes() {
  return (
    <g>
      {["Program", "Sensor"].map((name, i) => (
        <g key={name}>
          <Txt x={20} y={24 + i * 72} bold name="fill-muted">
            {name}
          </Txt>
          <rect x="20" y={32 + i * 72} width="300" height="30" rx="4" className="fill-surface-2" />
        </g>
      ))}
      <path d="M20 148 h300" strokeWidth="2" className="stroke-muted" />
      {[0, 1, 2, 3, 4, 5, 6].map((ms) => (
        <g key={ms}>
          <path d={`M${at(ms)} 148 v5`} strokeWidth="2" className="stroke-muted" />
          <Txt x={at(ms)} y={167} mid name="fill-muted" size={12}>
            {ms === 6 ? "6 ms" : ms}
          </Txt>
        </g>
      ))}
    </g>
  );
}

/** What the program does from one moment to another. */
export function Block({ from, to, name, colour, text, children }: { from: number; to: number; name: string; colour: string; text: string; children: string }) {
  return (
    <g className={name}>
      <rect x={at(from)} y="32" width={(to - from) * 50} height="30" rx="4" className={colour} />
      <Txt x={at((from + to) / 2)} y={52} mid name={text}>
        {children}
      </Txt>
    </g>
  );
}

/** The program looks for the answer. */
export function Look({ ms, name }: { ms: number; name: string }) {
  return (
    <g className={name}>
      <path d={`M${at(ms)} 28 V66`} strokeWidth="3" className="stroke-accent" />
      <Txt x={at(ms)} y={22} mid bold name="fill-accent">
        looks
      </Txt>
    </g>
  );
}

/** The answer arrives in the sensor's lane. */
export function Answer({ ms, name }: { ms: number; name: string }) {
  return (
    <g className={name}>
      <path d={`M${at(ms)} 134 V104`} strokeWidth="3" className="stroke-text" />
      <Txt x={at(ms) + 8} y={124} bold>
        answer
      </Txt>
    </g>
  );
}
