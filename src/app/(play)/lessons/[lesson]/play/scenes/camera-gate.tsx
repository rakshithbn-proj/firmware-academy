import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The driver has a buffer for the picture, at `0x8A410000` in memory. Before the camera may use it, the driver **maps** it: the kernel puts it into the gate's table, under a new address.",
  "The driver gives the camera that new address: `0xFFF00000`. The camera starts to write there.",
  "The gate looks the address up in the camera's table, finds it, and sends the bytes on to `0x8A410000`. The camera never sees the real address.",
  "What if the camera uses an address that's **not in the table**? The gate stops it. Nothing in memory changes, and the kernel writes a line into its log.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".entry", ON, ">0.4");
  tl.addLabel("s1").to(".asks", ON).to(".in", ON, "<");
  tl.addLabel("s2").to(".out", ON, ">0.3").to(".picture", ON, ">0.2");
  tl.addLabel("s3").to(".asks, .out", OFF).to(".wrong", ON).to(".refused", ON, ">0.3");
};

/** Lesson film: the gate looks an address up in the camera's table, and refuses one that isn't there. */
export function TheGate({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 236" label="The camera on top, the gate with its table in the middle, and memory below.">
      <Gate />
      <TableRow name="entry opacity-0" />
      <Address name="asks opacity-0">0xFFF00000</Address>
      <Address name="wrong fill-danger opacity-0">0x80000000</Address>
      <Txt x={258} y={212} bold name="refused fill-danger opacity-0">
        refused
      </Txt>
    </Film>
  );
}

/** Camera, gate and memory, one above the other, with an arrow into the gate and one out of it. */
export function Gate() {
  return (
    <g>
      <Box x={12} y={10} w={110} name="cam" tone="soft">
        Camera
      </Box>
      <Arrow x={67} y={48} dy={26} name="in opacity-0" tone="stroke-accent" />
      <rect x="12" y="80" width="316" height="72" rx="10" strokeWidth="2" className="fill-surface-2 stroke-text" />
      <Txt x={24} y={101} bold>
        Gate: the camera&apos;s table
      </Txt>
      <Arrow x={67} y={156} dy={26} name="out opacity-0" tone="stroke-accent" />
      <rect x="12" y="188" width="236" height="38" rx="8" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={24} y={212} bold>
        Memory
      </Txt>
      <Txt x={236} y={212} bold name="picture fill-accent opacity-0 [text-anchor:end]">
        picture
      </Txt>
    </g>
  );
}

/** The table's one line. */
export function TableRow({ name }: { name: string }) {
  return (
    <g className={name}>
      <rect x="20" y="110" width="300" height="34" rx="6" className="fill-accent-soft" />
      <Txt x={32} y={132} mono bold size={14}>
        0xFFF00000
      </Txt>
      <Txt x={170} y={132} mid bold name="fill-muted">
        is
      </Txt>
      <Txt x={308} y={132} mono bold size={14} name="[text-anchor:end]">
        0x8A410000
      </Txt>
    </g>
  );
}

/** The address the camera is using. */
export function Address({ name, children }: { name: string; children: string }) {
  return (
    <Txt x={136} y={33} mono bold size={15} name={name}>
      {children}
    </Txt>
  );
}
