import { Txt } from "./draw";

const PLACES = ["CPU's cache", "Memory", "Card"];

/** The three places where the packet's bytes can be, from top to bottom. 340 wide, 168 high. */
export function Places() {
  return PLACES.map((name, i) => (
    <g key={name}>
      <rect x="8" y={8 + i * 54} width="324" height="44" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <Txt x={20} y={35 + i * 54} bold size={14}>
        {name}
      </Txt>
    </g>
  ));
}

/** The bytes in one of the places. */
export function Bytes({ place, name, tone = "fill-accent", children }: { place: number; name: string; tone?: string; children: string }) {
  return (
    <g className={name}>
      <rect x="128" y={15 + place * 54} width="116" height="30" rx="6" className={tone} />
      <Txt x={186} y={35 + place * 54} mid bold name={tone === "fill-surface" ? "" : "fill-bg"}>
        {children}
      </Txt>
    </g>
  );
}

/** A remark at the right edge of a place. */
export function Remark({ place, name, tone, children }: { place: number; name: string; tone: string; children: string }) {
  return (
    <Txt x={322} y={35 + place * 54} bold name={`${name} ${tone} opacity-0 [text-anchor:end]`}>
      {children}
    </Txt>
  );
}
