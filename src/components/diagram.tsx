import { layoutDiagram, parseDiagram, type Point } from "@/lib/learning/diagram";

/** Filled triangle at `tip`, pointing away from `from`. */
function arrowhead(from: Point, tip: Point): string {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x);
  const at = (d: number, side: number) =>
    `${(tip.x - d * Math.cos(a) + side * Math.sin(a)).toFixed(1)},${(tip.y - d * Math.sin(a) - side * Math.cos(a)).toFixed(1)}`;
  return `${tip.x},${tip.y} ${at(9, 4.5)} ${at(9, -4.5)}`;
}

/** An architecture diagram drawn from text (PW-28). React elements only, so no markup from the text is interpreted. */
export function DiagramView({ text }: { text: string }) {
  const diagram = parseDiagram(text);
  const { width, height, boxes, links } = layoutDiagram(diagram);
  if (boxes.length === 0) return null;
  const summary = `Architecture diagram: ${boxes.length} boxes, ${links.length} links.`;
  return (
    <div className="overflow-x-auto rounded-xl bg-surface-2" role="region" aria-label="Architecture diagram" tabIndex={0} data-testid="diagram">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary} className="mx-auto block max-w-none">
        {links.map((l, i) => (
          <g key={i}>
            <polyline points={l.points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--muted)" strokeWidth={1.5} />
            <polygon points={arrowhead(l.points[l.points.length - 2], l.points[l.points.length - 1])} fill="var(--muted)" />
            {l.both && <polygon points={arrowhead(l.points[1], l.points[0])} fill="var(--muted)" />}
          </g>
        ))}
        {boxes.map((b, i) => {
          const rows = b.lines.length + (b.group ? 1 : 0);
          const top = b.y - (rows * 16) / 2 + 12;
          return (
            <g key={i}>
              <rect
                x={b.x - b.w / 2}
                y={b.y - b.h / 2}
                width={b.w}
                height={b.h}
                rx={8}
                fill="var(--surface)"
                stroke={b.group ? "var(--accent)" : "var(--border)"}
                strokeWidth={1.5}
              />
              {b.lines.map((line, k) => (
                <text key={k} x={b.x} y={top + k * 16} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--text)">
                  {line}
                </text>
              ))}
              {b.group && (
                <text x={b.x} y={top + b.lines.length * 16} textAnchor="middle" fontSize={11} fill="var(--accent)">
                  {b.group}
                </text>
              )}
            </g>
          );
        })}
        {links.map(
          (l, i) =>
            l.label && (
              <g key={i}>
                <rect x={l.label.x - l.label.w / 2} y={l.label.y - l.label.h / 2} width={l.label.w} height={l.label.h} fill="var(--surface-2)" />
                <text x={l.label.x} y={l.label.y + 4} textAnchor="middle" fontSize={11} fill="var(--text)">
                  {l.label.text}
                </text>
              </g>
            ),
        )}
      </svg>
    </div>
  );
}
