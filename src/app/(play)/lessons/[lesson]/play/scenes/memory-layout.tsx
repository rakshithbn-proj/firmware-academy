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
  addr: "`cmd` is right, so nothing looks wrong yet. But `addr` reads the `??` boxes, which the driver skipped. Now find `len`.",
  len: `It reads \`${valueOf(FIRMWARE, "len")}\`. That's really the lower half of our image's address.`,
};

/** `cmd` and `addr` are placed as examples. Tap the row where the 32-bit firmware looks for `len`. */
function FirmwareMap() {
  const [found, setFound] = useState(false);
  const [note, setNote] = useState(PLACED.addr);
  const placed = (name: string) => found || name !== "len";

  const drop = (row: number) => {
    if (found) return;
    const right = FIRMWARE.fields.find((f) => f.name === "len")!.at === row;
    setFound(right);
    if (right) setNote(PLACED.len);
    else if (row === 16) setNote("Not there. That's where the **driver** put it. Here, `addr` is only 4 boxes, and `len` comes straight after it.");
    else setNote("Not there. The fields come one after another with no gaps, so `len` starts right after `addr`.");
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="The firmware's fields, 4 bytes each">
        {FIRMWARE.fields.map((f) => (
          <div key={f.name} className={pieceClass(!placed(f.name))}>
            <span className="text-[13px] text-muted">{placed(f.name) ? "placed ✓" : "where?"}</span>
            <span className="font-mono font-semibold">{f.name}</span>
          </div>
        ))}
      </div>
      <div role="group" aria-label="The message">
        {ROWS.map((row) => {
          const f = FIRMWARE.fields.find((x) => x.at === row && placed(x.name));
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
        {found && <p className="mt-1 font-semibold">Same struct, same bytes, two different maps.</p>}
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

/** What to say after each change. */
const SAID = [
  "`addr` is an `unsigned long`: 8 boxes for the driver, 4 for the firmware. That moves everything after it.",
  "`addr` takes 8 boxes on both sides now, so the maps match. But each compiler still picks its own gaps. Some other 32-bit chips let 8 boxes start at 4, so there `addr` would move again.",
  "Every box has a name, so no compiler needs to add a gap. The driver sets both pads to 0.",
  "If a later change makes the struct any size but 24 bytes, the build stops. Scroll down to see your finished struct.",
];
const CHANGES = [
  "Make `addr` a `u64`: 8 boxes on every chip",
  "Name the gaps `pad` and `pad2`, so no compiler picks its own",
  "Check the size in every build, so nobody breaks it later",
];

/** Three changes to the struct, one after another, and what each side then finds in the message. */
function OneMap() {
  const [done, setDone] = useState(0);
  const named = done > 1;
  const fields = structOf({ u64: done > 0, named });
  const driver = layOut(fields, 8);
  const firmware = layOut(fields, 4);
  const bytes = named ? BYTES.map((b) => (b === "??" ? "00" : b)) : BYTES;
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
                <td className={`w-14 font-mono font-semibold ${d === f ? "" : "text-danger"}`}>{f ?? "unused"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-col gap-2">
        {/* The next change shows up when the one before is made; tapping a made change takes it back. */}
        {CHANGES.slice(0, done + 1).map((md, i) => (
          <button
            key={md}
            type="button"
            aria-pressed={i < done}
            className={`flex min-h-11 items-center gap-2 rounded-xl border-2 bg-surface px-3 py-1 text-left ${i < done ? "border-accent" : "border-border"}`}
            onClick={() => setDone(i < done ? i : i + 1)}
          >
            <span className="w-4 shrink-0 font-semibold text-accent" aria-hidden>
              {i < done ? "✓" : "+"}
            </span>
            <span>
              <Inline>{md}</Inline>
            </span>
          </button>
        ))}
      </div>
      <p role="status" className="min-h-24" data-testid="map-note">
        <Inline>{SAID[done]}</Inline>
      </p>
      {done === CHANGES.length && <Markdown>{FINISHED}</Markdown>}
    </div>
  );
}

export const layoutScenes: Record<string, ComponentType<SceneProps>> = {
  "two-readers": TwoReaders,
  "driver-map": DriverMap,
  "firmware-map": FirmwareMap,
  "one-map": OneMap,
};
