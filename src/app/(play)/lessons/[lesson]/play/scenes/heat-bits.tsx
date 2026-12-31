import { START } from "@/lib/play/heat-model";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "This is `CTRL` now: `0x31`. Bit 0 on the right is the heater: 1, so it's on. Bit 1 is the lamp: off. Bits 4 to 6 are the level: 011, that's 3.",
  "`CTRL = 0x02;` replaces **all eight** bits. The lamp is on now. But the heater is off, and the level is 0.",
  "Go back, and take `CTRL |= 0x02;` instead. `|` means \"or\": a bit is 1 if it was 1 before, **or** if it's 1 in `0x02`.",
  "So `0x31` becomes `0x33`. The lamp goes on, and everything else **stays as it was**.",
];
const ROWS = [START, 0x02, START | 0x02];
const X = (bit: number) => 100 + (7 - bit) * 28;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".names", ON).to(".v0", ON);
  tl.addLabel("s1").to(".v1", ON);
  tl.addLabel("s2").to(".v1", OFF).to(".or", ON);
  tl.addLabel("s3").to(".v2", ON);
};

/** One value of the register, bit by bit. Red where a 1 was lost, green where the lamp went on. */
function Bits({ value, y, name, sign }: { value: number; y: number; name: string; sign: string }) {
  return (
    <g className={`${name} opacity-0`}>
      <text x="8" y={y + 20} fontSize="13" xmlSpace="preserve" className="fill-text font-mono font-semibold">
        {`${sign}0x${value.toString(16).padStart(2, "0")}`}
      </text>
      {[7, 6, 5, 4, 3, 2, 1, 0].map((b) => {
        const on = (value >> b) & 1;
        const lost = name === "v1" && !on && (START >> b) & 1;
        return (
          <g key={b}>
            <rect x={X(b)} y={y} width="25" height="28" rx="5" strokeWidth="2" className={lost ? "fill-danger stroke-danger" : on ? "fill-accent stroke-accent" : "fill-surface-2 stroke-muted"} />
            <Txt x={X(b) + 12.5} y={y + 19} mid bold mono name={lost || on ? "fill-bg" : "fill-text"}>
              {String(on)}
            </Txt>
          </g>
        );
      })}
    </g>
  );
}

/** Lesson film: what = destroys and |= keeps. */
export function EightBits({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 172" label="The eight bits of the register, with level, lamp and heater named above them.">
      <g className="names opacity-0">
        <Txt x={X(5) + 12.5} y={16} mid bold size={12}>
          level
        </Txt>
        <path d={`M${X(6)} 22 H${X(4) + 25}`} strokeWidth="2" className="stroke-muted" />
        <Txt x={X(1) + 6} y={16} mid bold size={12}>
          lamp
        </Txt>
        <Txt x={334} y={16} bold size={12} name="[text-anchor:end]">
          heat
        </Txt>
      </g>
      <Bits value={ROWS[0]} y={30} name="v0" sign="" />
      <Bits value={ROWS[1]} y={80} name="v1" sign="= " />
      <Bits value={ROWS[1]} y={80} name="or" sign="| " />
      <Bits value={ROWS[2]} y={130} name="v2" sign="= " />
    </Film>
  );
}
