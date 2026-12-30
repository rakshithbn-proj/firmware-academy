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
