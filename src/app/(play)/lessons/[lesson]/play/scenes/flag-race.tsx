import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "Our image is copied. Thread A writes its size first: `len = 0x1000`. Memory still holds `0x0200`, the size of the last image.",
  "Then A writes `ready = 1`. Both writes still wait inside core 0. They aren't **visible** yet: core 1 can't read them.",
  "`ready` was written second, but it becomes visible **first**. The new `len` is still waiting.",
  "Thread B sees that `ready` is 1, so it reads `len`. It gets the **old** size, and shows only the top of our image.",
  "A moment later the new `len` is visible too. Too late. An Arm processor **may** do this, but usually doesn't. So the bug is rare, and hard to find.",
];

/** From one column to the next. */
const COLUMN = 112;

const build: Build = (tl) => {
  const show = { opacity: 1, duration: 0.3 };
  /** B reads: a copy slides out of memory to core 1. */
  const read = (name: string) => tl.fromTo(name, { x: -COLUMN }, { x: 0, opacity: 1 });

  tl.addLabel("s0").to(".write-len", show, "s0+=0.4").to(".first", show);

  tl.addLabel("s1").to(".write-ready", show).to(".second", show);

  tl.addLabel("s2").to(".write-ready", { x: COLUMN, duration: 0.9 }).to(".seen-first", show);

  tl.addLabel("s3");
  read(".read-ready");
  read(".read-len");
  tl.to(".old", show).to(".strip, .part", show);

  tl.addLabel("s4").to(".write-len", { x: COLUMN, duration: 0.9 }).to(".seen-second", show);
};

/** The flag is written second and becomes visible first, so the other core reads the old size. */
export function FlagRace({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 284"
      label="Core 0, memory and core 1 side by side. Two writes travel from core 0 to memory, and core 1 reads them there."
    >
      {/* Columns are 112 apart, so a value keeps its row as it moves. */}
      <Column x={6} title="Core 0" sub="thread A" />
      <Column x={118} title="Memory" sub="shared" />
      <Column x={230} title="Core 1" sub="thread B" />

      <Chip x={126} y={72} text="0x0200" />
      <Chip x={126} y={148} text="0" />

      <Note name="first" x={58} y={115} text="written 1st" />
      <Note name="second" x={58} y={191} text="written 2nd" />
      <Note name="seen-second" x={170} y={115} text="visible 2nd" />
      <Note name="seen-first" x={170} y={191} text="visible 1st" />

      <Chip name="read-ready" x={238} y={148} text="1" look="new" />
      <Chip name="read-len" x={238} y={72} text="0x0200" look="old" />
      <text x="282" y="115" textAnchor="middle" className="old fill-danger text-[13px] font-semibold opacity-0">
        old size
      </text>

      <Chip name="write-len" x={14} y={72} text="0x1000" look="new" />
      <Chip name="write-ready" x={14} y={148} text="1" look="new" />

      {/* 0x0200 of 0x1000 bytes is one eighth: 8 of 64 units. */}
      <rect x="14" y="212" width="88" height="64" className="fill-accent" />
      <text x="58" y="248" textAnchor="middle" className="fill-bg text-[13px] font-semibold">
        our image
      </text>
      <rect x="238" y="212" width="88" height="8" className="strip fill-accent opacity-0" />
      <rect x="238" y="212" width="88" height="64" fill="none" strokeWidth="2" className="stroke-muted" />
      <text x="282" y="252" textAnchor="middle" className="fill-muted text-[13px]">
        B shows
      </text>
      <g className="part opacity-0">
        <text x="170" y="236" textAnchor="middle" className="fill-danger text-[13px] font-semibold">
          only 0x0200
        </text>
        <text x="170" y="254" textAnchor="middle" className="fill-danger text-[13px] font-semibold">
          of 0x1000 bytes
        </text>
      </g>
    </Film>
  );
}

function Column({ x, title, sub }: { x: number; title: string; sub: string }) {
  const middle = x + 52;
  return (
    <>
      <rect x={x} y="6" width="104" height="196" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <text x={middle} y="25" textAnchor="middle" className="fill-text text-[14px] font-semibold">
        {title}
      </text>
      <text x={middle} y="42" textAnchor="middle" className="fill-muted text-[13px]">
        {sub}
      </text>
      {[
        ["len", 72],
        ["ready", 148],
      ].map(([name, y]) => (
        <g key={name}>
          <text x={middle} y={+y - 7} textAnchor="middle" className="fill-text font-mono text-[13px]">
            {name}
          </text>
          <rect x={x + 8} y={y} width="88" height="28" rx="6" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />
        </g>
      ))}
    </>
  );
}

const LOOK = {
  plain: ["fill-bg stroke-muted", "fill-text"],
  new: ["fill-accent stroke-accent", "fill-bg"],
  old: ["fill-bg stroke-danger", "fill-danger"],
};

/** A value. One with a name starts hidden. */
function Chip({ name, x, y, text, look = "plain" }: { name?: string; x: number; y: number; text: string; look?: keyof typeof LOOK }) {
  const [box, ink] = LOOK[look];
  return (
    <g className={name && `${name} opacity-0`}>
      <rect x={x} y={y} width="88" height="28" rx="6" strokeWidth="2" className={box} />
      <text x={x + 44} y={y + 19} textAnchor="middle" className={`${ink} font-mono text-[14px] font-semibold`}>
        {text}
      </text>
    </g>
  );
}

function Note({ name, x, y, text }: { name: string; x: number; y: number; text: string }) {
  return (
    <text x={x} y={y} textAnchor="middle" className={`${name} fill-text text-[13px] opacity-0`}>
      {text}
    </text>
  );
}
