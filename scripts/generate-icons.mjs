#!/usr/bin/env node
// Generates PWA icons (a stylised microcontroller) as PNGs with no dependencies.
//   node scripts/generate-icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const BG = [15, 157, 122]; // accent
const FG = [255, 255, 255];
const DARK = [11, 15, 20];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5, size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}
function inRoundRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
/** Chip glyph in unit coordinates (0..1), scaled into the [inset, 1-inset] box. */
function chipPixel(u, v) {
  // body
  if (inRoundRect(u, v, 0.27, 0.27, 0.73, 0.73, 0.06)) {
    if (inRoundRect(u, v, 0.37, 0.37, 0.63, 0.63, 0.03)) return "die";
    return "fg";
  }
  // pins: 3 per side
  for (const p of [0.36, 0.5, 0.64]) {
    const w = 0.035;
    if (Math.abs(u - p) < w && ((v > 0.15 && v < 0.27) || (v > 0.73 && v < 0.85))) return "fg";
    if (Math.abs(v - p) < w && ((u > 0.15 && u < 0.27) || (u > 0.73 && u < 0.85))) return "fg";
  }
  return null;
}
function icon({ maskable }) {
  return (x, y, size) => {
    const u = x / size, v = y / size;
    const inBg = maskable ? true : inRoundRect(u, v, 0, 0, 1, 1, 0.22);
    if (!inBg) return [0, 0, 0, 0];
    // maskable: keep the glyph within the 80% safe zone
    const s = maskable ? 0.72 : 1, off = (1 - s) / 2;
    const k = chipPixel((u - off) / s, (v - off) / s);
    if (k === "fg") return [...FG, 255];
    if (k === "die") return [...BG, 255];
    return [...BG, 255];
  };
}

mkdirSync("public/icons", { recursive: true });
const out = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];
for (const [name, size, maskable] of out) writeFileSync(`public/icons/${name}`, png(size, icon({ maskable })));
writeFileSync("public/icons/.gitkeep", "");
void DARK;
console.log("icons written to public/icons/");
