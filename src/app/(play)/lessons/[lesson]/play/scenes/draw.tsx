import type { ReactNode } from "react";

type Props = { x: number; y: number; children: ReactNode; /** Classes, such as the name a film moves it by. */ name?: string; size?: number; mono?: boolean; bold?: boolean; mid?: boolean };

/** Text in a film's SVG. Give a colour in `name` to replace the normal one. */
export function Txt({ x, y, children, name = "", size = 13, mono, bold, mid }: Props) {
  const colour = /\bfill-/.test(name) ? "" : "fill-text";
  return (
    <text x={x} y={y} fontSize={size} textAnchor={mid ? "middle" : undefined} className={`${name} ${colour} ${mono ? "font-mono" : ""} ${bold ? "font-semibold" : ""}`}>
      {children}
    </text>
  );
}

/** What a film's tweens use to show and hide things. */
export const ON = { opacity: 1, duration: 0.3 };
export const OFF = { opacity: 0, duration: 0.3 };

const TONES = {
  plain: ["fill-surface-2 stroke-muted", ""],
  soft: ["fill-accent-soft stroke-accent", ""],
  accent: ["fill-accent stroke-accent", "fill-bg"],
  danger: ["fill-danger stroke-danger", "fill-bg"],
  empty: ["fill-none stroke-muted", "fill-muted"],
};

/** A rounded box with one line of text in its middle. */
export function Box({ x, y, w, h = 34, name = "", tone = "plain", mono, size = 13, children }: { x: number; y: number; w: number; h?: number; name?: string; tone?: keyof typeof TONES; mono?: boolean; size?: number; children?: string }) {
  const [box, text] = TONES[tone];
  return (
    <g className={name}>
      <rect x={x} y={y} width={w} height={h} rx="8" strokeWidth="2" strokeDasharray={tone === "empty" ? "5 4" : undefined} className={box} />
      {children && (
        <Txt x={x + w / 2} y={y + h / 2 + size * 0.36} mid bold mono={mono} size={size} name={text}>
          {children}
        </Txt>
      )}
    </g>
  );
}

/** An arrow from one point to another, straight along or down. */
export function Arrow({ x, y, dx = 0, dy = 0, name = "", tone = "stroke-muted" }: { x: number; y: number; dx?: number; dy?: number; name?: string; tone?: string }) {
  const [a, b] = dx ? [Math.sign(dx) * -7, 5] : [5, Math.sign(dy) * -7];
  const head = dx ? `m${a} ${-b} l${-a} ${b} l${a} ${b}` : `m${-a} ${b} l${a} ${-b} l${a} ${b}`;
  return <path d={`M${x} ${y} l${dx} ${dy} ${head}`} fill="none" strokeWidth="2.5" className={`${name} ${tone}`} />;
}
