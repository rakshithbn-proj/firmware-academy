// The message in "Same message, two readers": 24 bytes the driver writes and the firmware reads.

export type Field = { name: string; type: "u32" | "u64" | "unsigned long" };
export type Layout = { fields: (Field & { at: number; size: number })[]; size: number };

/** "??" is a byte the driver never wrote. */
export const BYTES = "07 00 00 00 ?? ?? ?? ?? 00 60 45 23 01 00 00 00 00 10 00 00 ?? ?? ?? ??".split(" ");
/** The picture shows four bytes per row; these are the first offsets. */
export const ROWS = [0, 4, 8, 12, 16, 20];

/** The shared struct, as it was or with the lesson's two layout changes. */
export function structOf({ u64 = false, named = false } = {}): Field[] {
  const pad = (name: string): Field[] => (named ? [{ name, type: "u32" }] : []);
  return [
    { name: "cmd", type: "u32" },
    ...pad("pad"),
    { name: "addr", type: u64 ? "u64" : "unsigned long" },
    { name: "len", type: "u32" },
    ...pad("pad2"),
  ];
}

/** Where a compiler that aligns every field to its own size puts them (true of x86-64 and 32-bit RISC-V). */
export function layOut(fields: Field[], longSize: 4 | 8): Layout {
  const up = (n: number, to: number) => Math.ceil(n / to) * to;
  const placed: Layout["fields"] = [];
  let end = 0;
  for (const f of fields) {
    const size = f.type === "u32" ? 4 : f.type === "u64" ? 8 : longSize;
    const at = up(end, size);
    placed.push({ ...f, at, size });
    end = at + size;
  }
  return { fields: placed, size: up(end, Math.max(...placed.map((f) => f.size))) };
}

/** The name of what a reader finds in a row: a field, a "gap", or null when its struct has already ended. */
export function nameAt({ fields, size }: Layout, row: number): string | null {
  if (row >= size) return null;
  return fields.find((f) => row >= f.at && row < f.at + f.size)?.name ?? "gap";
}

/** A little-endian number: the byte at the lowest offset is its last two digits. */
export function read(bytes: string[], { at, size }: { at: number; size: number }): string {
  const digits = bytes.slice(at, at + size).reverse().join("");
  return `0x${digits.replace(/^0+(?=.)/, "")}`;
}
