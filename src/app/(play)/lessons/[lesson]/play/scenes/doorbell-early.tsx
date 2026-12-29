import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "Here's our job in memory, before the driver touches it. `len` is still `0x0200`, from the last job.",
  "The driver writes the new `len`, `0x1000`. For a moment it's **waiting inside the core**. It isn't in a cache or in memory yet.",
  "Next, the driver rings the **doorbell**. An Arm core may let a later write overtake an earlier one. So the doorbell gets out first.",
  "The GPU answers at once and reads our job. It finds the **old** `len`, `0x0200`.",
  "Now the new `len` lands in memory. Too late: the GPU has already started, and it copies only `0x0200` bytes.",
];

const build: Build = (tl) => {
  const show = { opacity: 1, duration: 0.3 };
  tl.addLabel("s0").from(".job", { opacity: 0 });
  tl.addLabel("s1").to(".len", show).to(".waiting", show, ">0.3");
  tl.addLabel("s2").to(".bell", show).to(".bell", { x: 186, duration: 1.2 }, ">0.3");
  tl.addLabel("s3").to(".read", show).to(".read", { x: 92, y: -102, duration: 1.2 }, ">0.3");
  tl.addLabel("s4").to(".waiting", { opacity: 0, duration: 0.3 }).to(".len", { x: 94, y: 102, duration: 1.2 }).to(".late", show);
};

/** The new len is still inside the core when the doorbell reaches the GPU. */
export function EarlyDoorbell({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 250"
      label="An Arm core on the left, the GPU on the right and memory with our job below. The doorbell reaches the GPU before the new len reaches memory."
    >
      <Box x={8} y={28} width={136} height={88} label="Arm core" />
      <Box x={192} y={28} width={140} height={88} label="GPU" />
      <Box x={8} y={172} width={324} height={44} label="Memory" />
      <g className="job">
        <text x="20" y="199" className="fill-text text-[13px]">
          our job
        </text>
        <Chip x={112} y={180} text="len = 0x0200" look="fill-surface stroke-border" />
      </g>
      <text x="12" y="134" className="waiting fill-text text-[13px] opacity-0">
        still waiting
      </text>
      {/* Every moving chip is drawn where it starts. */}
      <Chip name="read" x={112} y={180} text="len = 0x0200" look="fill-bg stroke-danger" />
      <Chip name="len" x={18} y={78} text="len = 0x1000" look="fill-bg stroke-accent" />
      <Chip name="bell" x={18} y={40} text="doorbell = 1" look="fill-accent stroke-accent" ink="fill-bg" />
      <text x="12" y="239" className="late fill-danger text-[15px] font-semibold opacity-0">
        Too late: 0x0200 bytes copied
      </text>
    </Film>
  );
}

function Box({ x, y, width, height, label }: { x: number; y: number; width: number; height: number; label: string }) {
  return (
    <>
      <text x={x + 4} y={y - 9} className="fill-text text-[14px] font-semibold">
        {label}
      </text>
      <rect x={x} y={y} width={width} height={height} rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
    </>
  );
}

function Chip({ name, x, y, text, look, ink = "fill-text" }: { name?: string; x: number; y: number; text: string; look: string; ink?: string }) {
  return (
    <g className={name && `${name} opacity-0`}>
      <rect x={x} y={y} width="116" height="28" rx="6" strokeWidth="2" className={look} />
      <text x={x + 58} y={y + 19} textAnchor="middle" className={`${ink} font-mono text-[13px]`}>
        {text}
      </text>
    </g>
  );
}
