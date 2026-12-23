// Architecture diagrams from text (PW-28, ADR-046): parser and layered layout. Pure, no DOM.
//
//   Sensor -> MCU: SPI, 1 kHz      a link with a label
//   MCU <-> Radio                  both directions
//   Battery -> PMIC -> MCU         a chain
//   Debug header                   a box on its own
//   group Safety: MCU, Watchdog    caption boxes with a domain or partition
//   # comment

export const MAX_DIAGRAM_CHARS = 4000;
const MAX_NODES = 40;
const MAX_EDGES = 80;
const MAX_NAME = 48;

export type DiagramNode = { name: string; group: string | null };
export type DiagramEdge = { from: number; to: number; label: string; both: boolean };
export type Diagram = { nodes: DiagramNode[]; edges: DiagramEdge[]; errors: { line: number; message: string }[] };

/** Text as stored: one length limit for the browser, the server and the AI prompt. */
export const cleanDiagram = (v: unknown): string => (typeof v === "string" ? v.slice(0, MAX_DIAGRAM_CHARS) : "");

// Phone keyboards turn "--" into a dash, so any run of dashes before ">" counts as one hyphen.
const DASHES = /[-–—]+(?=>)/g;
const ARROW = /\s*(<?->|[→↔])\s*/;

export function parseDiagram(text: string): Diagram {
  const nodes: DiagramNode[] = [];
  const index = new Map<string, number>();
  const edges: DiagramEdge[] = [];
  const errors: Diagram["errors"] = [];

  cleanDiagram(text)
    .split("\n")
    .forEach((raw, i) => {
      const line = raw.trim().replace(DASHES, "-");
      const fail = (message: string) => void errors.push({ line: i + 1, message });
      if (!line || line.startsWith("#")) return;

      const add = (name: string): number | null => {
        const key = name.toLowerCase();
        const known = index.get(key);
        if (known !== undefined) return known;
        if (nodes.length >= MAX_NODES) {
          fail(`Too many boxes (at most ${MAX_NODES}).`);
          return null;
        }
        index.set(key, nodes.length);
        return nodes.push({ name, group: null }) - 1;
      };
      const badName = (name: string) => !name || name.length > MAX_NAME;
      const nameError = `Box names need 1 to ${MAX_NAME} characters.`;

      const group = /^group\s+([^:]+):\s*(.+)$/i.exec(line);
      if (group && !ARROW.test(line)) {
        const title = group[1].trim();
        const members = group[2].split(",").map((m) => m.trim());
        if (badName(title) || members.some(badName)) return fail(nameError);
        for (const m of members) {
          const n = add(m);
          if (n !== null) nodes[n].group = title;
        }
        return;
      }

      const parts = line.split(ARROW); // name, arrow, name, arrow, name…
      if (parts.length === 1) {
        if (line.includes(":")) return fail("Expected “A -> B: label” or a box name.");
        if (badName(line)) return fail(nameError);
        add(line);
        return;
      }
      // The label follows the last box: "A -> B: label".
      const last = parts[parts.length - 1];
      const colon = last.indexOf(":");
      const label = colon < 0 ? "" : last.slice(colon + 1).trim();
      if (colon >= 0) parts[parts.length - 1] = last.slice(0, colon).trim();
      const names = parts.filter((_, k) => k % 2 === 0);
      if (names.some(badName)) return fail(nameError);
      for (let k = 0; k + 2 < parts.length; k += 2) {
        const from = add(parts[k]);
        const to = add(parts[k + 2]);
        if (from === null || to === null) return;
        if (from === to) {
          fail("A box can’t link to itself.");
          continue;
        }
        if (edges.length >= MAX_EDGES) return fail(`Too many links (at most ${MAX_EDGES}).`);
        edges.push({ from, to, label: k + 3 === parts.length ? label : "", both: /^[<↔]/.test(parts[k + 1]) });
      }
    });
  return { nodes, edges, errors };
}

// ─── Layout ──────────────────────────────────────────────────────────────────

export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Layout = {
  width: number;
  height: number;
  boxes: (Box & { lines: string[]; group: string | null })[];
  /** Points run in the direction of the link, so the arrowhead belongs at the last one. */
  links: { points: Point[]; both: boolean; label: (Box & { text: string }) | null }[];
};

const CHAR = 7.4; // 12 px semibold text, rounded up
const LINE = 16;
const GAP_X = 28;
const GAP_Y = 72; // room for three labels, one above the other, and an arrowhead
const PAD = 16;
const MAX_LABEL = 30;

/** Break a name into lines of about `max` characters at spaces; a long word is cut. */
export function wrapName(name: string, max = 16): string[] {
  const lines: string[] = [];
  for (const word of name.split(/\s+/).flatMap((w) => w.match(new RegExp(`.{1,${max}}`, "gu")) ?? [])) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

const overlaps = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h; // x, y are centres

/**
 * Top-to-bottom layered layout (Sugiyama style): reverse links that close a cycle, put every box below its inputs,
 * route long links through the layers between, order each layer to reduce crossings, then centre the rows.
 */
export function layoutDiagram({ nodes, edges }: Pick<Diagram, "nodes" | "edges">): Layout {
  const n = nodes.length;
  if (n === 0) return { width: 0, height: 0, boxes: [], links: [] };

  // 1. Depth-first search: a link back to a box still on the stack closes a cycle.
  const out: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => out[e.from].push(i));
  const reversed = new Set<number>();
  const state = new Uint8Array(n);
  const order: number[] = [];
  const visit = (v: number) => {
    state[v] = 1;
    for (const i of out[v]) {
      if (state[edges[i].to] === 1) reversed.add(i);
      else if (state[edges[i].to] === 0) visit(edges[i].to);
    }
    state[v] = 2;
    order.push(v);
  };
  for (let v = 0; v < n; v++) if (state[v] === 0) visit(v);
  order.reverse(); // topological order of the acyclic graph

  // 2. Longest path from the sources gives the layer.
  const down = edges.map((e, i) => (reversed.has(i) ? { from: e.to, to: e.from } : { from: e.from, to: e.to }));
  const layer = new Array<number>(n).fill(0);
  for (const v of order) for (const e of down) if (e.from === v) layer[e.to] = Math.max(layer[e.to], layer[v] + 1);

  // 3. Items per layer: boxes, plus a narrow waypoint wherever a link passes through.
  type Item = { w: number; h: number; x: number; y: number; up: Item[]; down: Item[] };
  const lines = nodes.map((b) => wrapName(b.name));
  const items: Item[] = nodes.map((b, v) => ({
    w: Math.max(72, Math.max(...lines[v].map((l) => l.length), b.group?.length ?? 0) * CHAR + 24),
    h: lines[v].length * LINE + (b.group ? LINE : 0) + 18,
    x: 0,
    y: 0,
    up: [],
    down: [],
  }));
  const rows: Item[][] = Array.from({ length: Math.max(...layer) + 1 }, () => []);
  nodes.forEach((_, v) => rows[layer[v]].push(items[v]));
  const routes = down.map((e) => {
    const route = [items[e.from]];
    for (let l = layer[e.from] + 1; l < layer[e.to]; l++) {
      const way: Item = { w: 16, h: 0, x: 0, y: 0, up: [], down: [] };
      rows[l].push(way);
      route.push(way);
    }
    route.push(items[e.to]);
    for (let k = 1; k < route.length; k++) {
      route[k - 1].down.push(route[k]);
      route[k].up.push(route[k - 1]);
    }
    return route;
  });

  // 4. A few barycentre sweeps: place each item near the average position of its neighbours.
  const place = (row: Item[]) => {
    const total = row.reduce((s, i) => s + i.w, 0) + GAP_X * (row.length - 1);
    let x = -total / 2;
    for (const i of row) {
      i.x = x + i.w / 2;
      x += i.w + GAP_X;
    }
    return total;
  };
  rows.forEach(place);
  for (let sweep = 0; sweep < 6; sweep++) {
    const side = sweep % 2 === 0 ? "up" : "down";
    for (const row of sweep % 2 === 0 ? rows : [...rows].reverse()) {
      const centre = new Map(row.map((i) => [i, i[side].length ? i[side].reduce((s, o) => s + o.x, 0) / i[side].length : i.x]));
      row.sort((a, b) => centre.get(a)! - centre.get(b)!);
      place(row);
    }
  }
  let y = 0;
  for (const row of rows) {
    const h = Math.max(...row.map((i) => i.h));
    for (const i of row) {
      i.y = y + h / 2;
      if (i.h === 0) i.h = h; // a waypoint crosses the whole row, straight down between the boxes
    }
    y += h + GAP_Y;
  }

  // 5. Links. Two boxes linked both ways get parallel lines instead of one on top of the other.
  const seen = new Map<string, number>();
  const boxes = items.slice(0, n).map((i, v) => ({ x: i.x, y: i.y, w: i.w, h: i.h, lines: lines[v], group: nodes[v].group }));
  const labels: Box[] = [];
  const links = routes.map((route, i) => {
    const pair = `${down[i].from}-${down[i].to}`;
    const nth = seen.get(pair) ?? 0;
    seen.set(pair, nth + 1);
    const shift = nth === 0 ? 0 : (nth % 2 ? 1 : -1) * Math.ceil(nth / 2) * 14;
    const points = route.flatMap((r, k) => [
      ...(k > 0 ? [{ x: r.x + shift, y: r.y - r.h / 2 }] : []),
      ...(k < route.length - 1 ? [{ x: r.x + shift, y: r.y + r.h / 2 }] : []),
    ]);
    if (reversed.has(i)) points.reverse();
    let label: (Box & { text: string }) | null = null;
    const full = edges[i].label;
    if (full) {
      const text = full.length > MAX_LABEL ? `${full.slice(0, MAX_LABEL - 1)}…` : full;
      const mid = 2 * Math.floor((route.length - 2) / 2); // even: a segment between two rows
      const [a, b] = [points[mid], points[mid + 1]];
      const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: text.length * 6.4 + 8, h: 15, text });
      // The first position along the link that is free; the middle if none is.
      label = [0.5, 0.28, 0.72].map(at).find((c) => ![...labels, ...boxes].some((o) => overlaps(c, o))) ?? at(0.5);
      labels.push(label);
    }
    return { points, both: edges[i].both, label };
  });

  // 6. Move everything into positive coordinates with a margin.
  const spans = [...boxes, ...labels, ...links.flatMap((l) => l.points.map((p) => ({ ...p, w: 0, h: 0 })))];
  const minX = Math.min(...spans.map((s) => s.x - s.w / 2)) - PAD;
  const minY = Math.min(...spans.map((s) => s.y - s.h / 2)) - PAD;
  const maxX = Math.max(...spans.map((s) => s.x + s.w / 2)) + PAD;
  const maxY = Math.max(...spans.map((s) => s.y + s.h / 2)) + PAD;
  const move = <T extends Point>(p: T): T => ({ ...p, x: Math.round((p.x - minX) * 10) / 10, y: Math.round((p.y - minY) * 10) / 10 });
  return {
    width: Math.ceil(maxX - minX),
    height: Math.ceil(maxY - minY),
    boxes: boxes.map(move),
    links: links.map((l) => ({ ...l, points: l.points.map(move), label: l.label && move(l.label) })),
  };
}
