"use client";

import { useState, type ComponentType } from "react";
import { Markdown } from "@/components/markdown";
import { BYTES, layOut, nameAt, read, ROWS, structOf } from "@/lib/play/message";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Inline } from "../inline";

const DRIVER = layOut(structOf(), 8);
const FIRMWARE = layOut(structOf(), 4);
const valueOf = (layout: typeof DRIVER, name: string) => read(BYTES, layout.fields.find((f) => f.name === name)!);

const label = (row: number, bytes = BYTES) => `Boxes ${row} to ${row + 3}: ${bytes.slice(row, row + 4).join(" ")}`;

const TONES = { plain: "fill-bg stroke-border", good: "fill-accent-soft stroke-accent", bad: "fill-bg stroke-danger" };

/** Four bytes of the message with their offset, 175 x 30. Every screen draws the message with this. */
function Row({ row, bytes = BYTES, tone = "plain" }: { row: number; bytes?: string[]; tone?: keyof typeof TONES }) {
  return (
    <>
      <text x="18" y="20" textAnchor="end" className="fill-muted font-mono text-[12px]">
        {row}
      </text>
      {bytes.slice(row, row + 4).map((b, i) => (
        <g key={i}>
          <rect
            x={26 + i * 38}
            width="34"
            height="30"
            rx="6"
            strokeWidth="2"
            strokeDasharray={b === "??" ? "4 3" : undefined}
            className={`transition-colors motion-reduce:transition-none ${TONES[tone]}`}
          />
          <text x={43 + i * 38} y="20" textAnchor="middle" className="fill-text font-mono text-[14px] font-semibold">
            {b}
          </text>
        </g>
      ))}
    </>
  );
}

function RowPicture(props: Parameters<typeof Row>[0]) {
  return (
    <svg viewBox="0 -1 176 32" width="176" height="32" className="shrink-0" aria-hidden>
      <Row {...props} />
    </svg>
  );
}

const CAPTIONS = [
  `The driver writes our **message** into memory that the firmware can read too: copy our image, \`${valueOf(DRIVER, "len")}\` bytes.`,
  "The message is 24 boxes, one **byte** in each. The number on the left is the first box in that row. The driver never wrote to the `??` boxes.",
  `The firmware reads the same boxes. It tries to copy \`${valueOf(FIRMWARE, "len")}\` bytes.`,
  "Nobody changed a byte, and both programs were built from the **same struct**. So how can one message give two numbers?",
];

const build: Build = (tl) => {
  tl.addLabel("s0")
    .to(".writes", { opacity: 1, duration: 0.3 }, "+=0.4")
    .from(".row", { x: 40, opacity: 0, stagger: 0.2 });

  tl.addLabel("s1").to(".gap", { opacity: 0.25, duration: 0.35, yoyo: true, repeat: 3 });

  tl.addLabel("s2")
    .to(".firmware, .scan", { opacity: 1, duration: 0.3 })
    .to(".scan", { y: 190, duration: 1.5, ease: "steps(5)" })
    .to(".scan", { opacity: 0, duration: 0.3 }, "+=0.3")
    .to(".result", { opacity: 1, duration: 0.3 }, "<");

  tl.addLabel("s3").to(".number", { opacity: 0.25, duration: 0.35, yoyo: true, repeat: 3 });
};

/** The puzzle: one message, and two readers that find different lengths in it. */
function TwoReaders({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 264"
      label="A message of 24 bytes. The driver wrote it to copy hex 1000 bytes. The firmware reads it as hex 23456000 bytes."
    >
      <text x="32" y="18" className="fill-muted text-[13px]">
        Our message
      </text>
      {ROWS.map((row, i) => (
        <g key={row} transform={`translate(6 ${30 + i * 38})`}>
          <g className="row">
            <g className={BYTES[row] === "??" ? "gap" : undefined}>
              <Row row={row} />
            </g>
          </g>
        </g>
      ))}
      <rect x="28" y="26" width="156" height="38" rx="9" fill="none" strokeWidth="3" className="scan stroke-accent opacity-0" />

      <Reader y={30} name="Driver" says="wants to copy" />
      <text x="269" y="114" textAnchor="middle" className="number fill-accent font-mono text-[15px] font-semibold">
        {valueOf(DRIVER, "len")}
      </text>
      <path d="M203 83 H189 m6 -5 l-6 5 l6 5" fill="none" strokeWidth="2" className="writes stroke-accent opacity-0" />

      <g className="firmware opacity-0">
        <Reader y={144} name="Firmware" says="tries to copy" />
        <path d="M189 197 H203 m-6 -5 l6 5 l-6 5" fill="none" strokeWidth="2" className="stroke-accent" />
        <g className="result opacity-0">
          <text x="269" y="228" textAnchor="middle" className="number fill-danger font-mono text-[15px] font-semibold">
            {valueOf(FIRMWARE, "len")}
          </text>
        </g>
      </g>
    </Film>
  );
}

function Reader({ y, name, says }: { y: number; name: string; says: string }) {
  return (
    <g transform={`translate(206 ${y})`}>
      <rect width="126" height="106" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <text x="63" y="34" textAnchor="middle" className="fill-text text-[15px] font-semibold">
        {name}
      </text>
      <text x="63" y="58" textAnchor="middle" className="fill-muted text-[13px]">
        {says}
      </text>
    </g>
  );
}

const ABOUT: Record<string, string> = {
  cmd: "`cmd` is a `u32`, which is always 4 boxes. It starts at offset 0, and `7` means copy.",
  addr: `\`addr\` takes 8 boxes on this 64-bit chip, from offset 8. It says where our image is: \`${valueOf(DRIVER, "addr")}\`.`,
  len: `\`len\` starts at 16. The boxes \`00 10 00 00\` mean \`${valueOf(DRIVER, "len")}\`, because the smallest part is stored first. That's **little-endian**.`,
  gap4: "A gap, called **padding**. An 8-byte field must start at a multiple of 8 here. That rule is **alignment**. So the compiler skipped 4 boxes, and nobody wrote to them.",
  gap20: "More **padding**. The struct's size must be a multiple of 8 too, so that `addr` still lines up if another message follows.",
};

const pieceClass = (on: boolean) =>
  `flex min-h-14 flex-col items-center justify-center rounded-xl border-2 bg-surface px-1 ${on ? "border-accent" : "border-border"}`;

/** Tap a field or a row to see which boxes the driver gave it. */
function DriverMap() {
  const [picked, setPicked] = useState("cmd");
  const at = (row: number) => {
    const name = nameAt(DRIVER, row)!;
    return name === "gap" ? `gap${row}` : name;
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="The driver's struct">
        {DRIVER.fields.map((f) => (
          <button key={f.name} type="button" aria-pressed={picked === f.name} className={pieceClass(picked === f.name)} onClick={() => setPicked(f.name)}>
            <span className="text-[13px] text-muted">{f.type}</span>
            <span className="font-mono font-semibold">{f.name}</span>
          </button>
        ))}
      </div>
      <div role="group" aria-label="The message">
        {ROWS.map((row) => {
          const on = picked === at(row);
          return (
            <button
              key={row}
              type="button"
              aria-pressed={on}
              data-testid={`row-${row}`}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg"
              onClick={() => setPicked(at(row))}
            >
              <span className="sr-only">{label(row)}</span>
              <RowPicture row={row} tone={on ? "good" : "plain"} />
              {on && <span className="font-mono text-[13px] font-semibold text-accent">{nameAt(DRIVER, row)}</span>}
            </button>
          );
        })}
      </div>
      <p role="status" className="min-h-24" data-testid="map-note">
        <Inline>{ABOUT[picked]}</Inline>
      </p>
    </div>
  );
}

const PLACED: Record<string, string> = {
  cmd: `It reads \`${valueOf(FIRMWARE, "cmd")}\`: copy. That's correct, which makes the bug harder to spot.`,
  addr: "It reads the `??` boxes. The driver skipped those, so the firmware copies from a place nobody chose.",
  len: `It reads \`${valueOf(FIRMWARE, "len")}\`. That's really the lower half of our image's address.`,
};

/** Pick up a field, then tap the row where the 32-bit firmware looks for it. */
function FirmwareMap() {
  const [placed, setPlaced] = useState<string[]>([]);
  const [held, setHeld] = useState<string | undefined>("cmd");
  const [note, setNote] = useState("");
  const names = FIRMWARE.fields.map((f) => f.name);

  const drop = (row: number) => {
    if (!held) return;
    const i = names.indexOf(held);
    if (FIRMWARE.fields[i].at !== row) {
      const driverSpot = DRIVER.fields[i].at === row ? "That's where the driver put it. " : "";
      setNote(
        i === 0
          ? "Not there. `cmd` is the first field, so it starts at offset 0."
          : `Not there. ${driverSpot}No field is 8 bytes here, so there are no gaps. \`${held}\` comes straight after \`${names[i - 1]}\`.`,
      );
      return;
    }
    const now = [...placed, held];
    setPlaced(now);
    setHeld(names.find((n) => !now.includes(n)));
    setNote(PLACED[held]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="The firmware's fields, 4 bytes each">
        {FIRMWARE.fields.map((f) => (
          <button
            key={f.name}
            type="button"
            aria-pressed={held === f.name}
            disabled={placed.includes(f.name)}
            className={pieceClass(held === f.name)}
            onClick={() => setHeld(f.name)}
          >
            <span className="text-[13px] text-muted">{placed.includes(f.name) ? "placed ✓" : f.type}</span>
            <span className="font-mono font-semibold">{f.name}</span>
          </button>
        ))}
      </div>
      <div role="group" aria-label="The message">
        {ROWS.map((row) => {
          const f = FIRMWARE.fields.find((x) => x.at === row && placed.includes(x.name));
          return (
            <button
              key={row}
              type="button"
              data-testid={`row-${row}`}
              className="flex min-h-11 w-full items-center gap-3 rounded-lg"
              onClick={() => drop(row)}
            >
              <span className="sr-only">{label(row)}</span>
              <RowPicture row={row} tone={!f ? "plain" : f.name === "cmd" ? "good" : "bad"} />
              {f && (
                <span className={`font-mono text-[13px] font-semibold ${f.name === "cmd" ? "text-accent" : "text-danger"}`}>
                  {f.name} {read(BYTES, f)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div role="status" className="min-h-24" data-testid="map-note">
        <p>
          <Inline>{note}</Inline>
        </p>
        {!held && <p className="mt-1 font-semibold">Same struct, same bytes, two different maps.</p>}
      </div>
    </div>
  );
}

const FINISHED = `\`\`\`c
struct msg {
    u32 cmd;
    u32 pad;   /* always 0 */
    u64 addr;
    u32 len;
    u32 pad2;  /* always 0 */
};
static_assert(sizeof(struct msg) == 24);
\`\`\``;

function sayMap(u64: boolean, named: boolean, check: boolean, firmwareSize: number): string {
  if (check && firmwareSize !== DRIVER.size)
    return `The firmware's build stops: its struct is ${firmwareSize} bytes, not ${DRIVER.size}. The bug is caught before it runs, but \`unsigned long\` still needs fixing.`;
  if (!u64 && named) return "Both sides have the pads now, but `unsigned long` is still 8 bytes for one and 4 for the other. So `len` still moves.";
  if (!u64) return "The struct says `unsigned long addr`: 8 bytes for the driver, 4 for the firmware.";
  if (!named) return "A `u64` is 8 bytes on both sides, so the maps match. But each compiler still picks its own gaps. On 32-bit x86, `addr` would start at 4.";
  if (!check) return "Every box has a name, so no compiler needs to add a gap. The driver sets both pads to 0.";
  return "If a later change makes the struct any size but 24 bytes, the build stops. Scroll down to see your finished struct.";
}

/** Three changes to the struct, in any order, and what each side then finds in the message. */
function OneMap() {
  const [u64, setU64] = useState(false);
  const [named, setNamed] = useState(false);
  const [check, setCheck] = useState(false);
  const fields = structOf({ u64, named });
  const driver = layOut(fields, 8);
  const firmware = layOut(fields, 4);
  const bytes = named ? BYTES.map((b) => (b === "??" ? "00" : b)) : BYTES;
  const changes = [
    { md: "Make `addr` a `u64`", on: u64, set: setU64 },
    { md: "Name the gaps `pad` and `pad2`", on: named, set: setNamed },
    { md: "Check the size in every build", on: check, set: setCheck },
  ];
  return (
    <div className="flex flex-col gap-3">
      <table className="self-center text-[13px]" data-testid="both-maps">
        <thead>
          <tr>
            <th scope="col" className="pb-1 text-right font-semibold">
              Driver
            </th>
            <th scope="col" className="pb-1 font-normal text-muted">
              Our message
            </th>
            <th scope="col" className="pb-1 text-left font-semibold">
              Firmware
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => {
            const [d, f] = [nameAt(driver, row), nameAt(firmware, row)];
            return (
              <tr key={row} data-testid={`maps-${row}`}>
                <td className="w-14 text-right font-mono font-semibold">{d}</td>
                <td className="px-2 py-px">
                  <span className="sr-only">{label(row, bytes)}</span>
                  <RowPicture row={row} bytes={bytes} tone={d === f ? "good" : "plain"} />
                </td>
                <td className={`w-14 font-mono font-semibold ${d === f ? "" : "text-danger"}`}>{f ?? "end"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-col gap-2">
        {changes.map((c) => (
          <button
            key={c.md}
            type="button"
            aria-pressed={c.on}
            className={`flex min-h-11 items-center gap-2 rounded-xl border-2 bg-surface px-3 text-left ${c.on ? "border-accent" : "border-border"}`}
            onClick={() => c.set(!c.on)}
          >
            <span className="w-4 shrink-0 font-semibold text-accent" aria-hidden>
              {c.on ? "✓" : "+"}
            </span>
            <span>
              <Inline>{c.md}</Inline>
            </span>
          </button>
        ))}
      </div>
      <p role="status" className="min-h-24" data-testid="map-note">
        <Inline>{sayMap(u64, named, check, firmware.size)}</Inline>
      </p>
      {u64 && named && check && <Markdown>{FINISHED}</Markdown>}
    </div>
  );
}

export const layoutScenes: Record<string, ComponentType<SceneProps>> = {
  "two-readers": TwoReaders,
  "driver-map": DriverMap,
  "firmware-map": FirmwareMap,
  "one-map": OneMap,
};
