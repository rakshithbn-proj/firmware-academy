import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "Our ring is **full** again, and the worker is about to run `0xA1`. `t` is its copy of `tail`. But its two lines are the **wrong way round**.",
  "It stores `tail = 0x1` first. That says slot 0 is **free**. But `0xA1` hasn't run yet, and that slot holds the only copy.",
  "An interrupt lands right here. The handler sees room for one more, so it writes `0xA5` into slot 0, **over** `0xA1`.",
  "The handler returns, and the worker runs whatever is in slot 0. That's `0xA5` now. `0xA1` is **lost**, and nothing reports an error.",
  "The worker carries on with slots 1, 2 and 3. Then it's slot 0's turn again, and `0xA5` runs a **second time**.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };

  tl.addLabel("s0").from(".job", { opacity: 0, stagger: 0.2 });

  tl.addLabel("s1").to(".at", on);
  tl.to(".tail0", off, ">0.4").to(".tail1", on);
  tl.to(".edge0, .waiting0", off).to(".free0", on);

  tl.addLabel("s2").to(".paused", on).to(".handler", on);
  tl.to(".old", off, ">0.6").to(".new", on).to(".free0", off).to(".edge0, .waiting0", on);
  tl.to(".head4", off).to(".head5", on);

  tl.addLabel("s3").to(".handler, .paused", off).to(".at", { y: 26 });
  tl.to(".ran0", on, ">0.2").to(".gone", on);

  tl.addLabel("s4").to(".gone", off);
  for (const t of [1, 2, 3, 4]) {
    const slot = t & 3;
    tl.to(`.t${t - 1}, .tail${t}, .edge${slot}, .waiting${slot}`, off, ">0.2");
    tl.to(`.t${t}, .tail${t + 1}, .free${slot}, .ran${t}`, on, "<");
  }
  tl.to(".twice", on, ">0.2");
};

/** Lesson 2's film: the worker frees a slot before it runs the job in it, and an interrupt overwrites that job. */
export function FreedTooEarly({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 280"
      label="The worker's two lines, the ring's four slots with head and tail, and the jobs the worker ran."
    >
      <rect x="8" y="8" width="324" height="64" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <rect x="80" y="14" width="158" height="25" rx="6" strokeWidth="2" className="at fill-accent-soft stroke-accent opacity-0" />
      <text x="16" y="31" className="fill-text text-[14px] font-semibold">
        Worker
      </text>
      <text x="16" y="57" className="paused fill-text text-[13px] opacity-0">
        paused
      </text>
      <Mono x={88} y={31} text="tail = t + 1;" />
      <Mono x={88} y={57} text="run(&slot[t & 3]);" />
      {[0, 1, 2, 3, 4].map((t) => (
        <Mono key={t} x={262} y={31} text={`t = 0x${t}`} name={`t${t} ${t ? "opacity-0" : ""}`} />
      ))}

      <g className="handler opacity-0">
        <rect x="8" y="80" width="324" height="32" rx="10" strokeWidth="2" className="fill-surface stroke-accent" />
        <text x="16" y="101" className="fill-text text-[13px]">
          Handler: 0x4 - 0x1 = 0x3. There&apos;s room.
        </text>
      </g>

      {[0, 1, 2, 3].map((slot) => {
        const x = 8 + slot * 84;
        const mid = x + 36;
        return (
          <g key={slot}>
            <text x={mid} y="130" textAnchor="middle" className="fill-muted text-[13px]">
              slot {slot}
            </text>
            <rect x={x} y="137" width="72" height="50" rx="8" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />
            <rect x={x} y="137" width="72" height="50" rx="8" strokeWidth="2" className={`edge${slot} fill-surface-2 stroke-accent`} />
            <g className="job">
              <text x={mid} y="158" textAnchor="middle" className={`${slot ? "" : "old "}fill-text font-mono text-[15px] font-semibold`}>
                0xA{slot + 1}
              </text>
            </g>
            <text x={mid} y="178" textAnchor="middle" className={`waiting${slot} fill-text text-[13px]`}>
              waiting
            </text>
            <text x={mid} y="178" textAnchor="middle" className={`free${slot} fill-text text-[13px] opacity-0`}>
              free
            </text>
          </g>
        );
      })}
      <text x="44" y="158" textAnchor="middle" className="new fill-danger font-mono text-[15px] font-semibold opacity-0">
        0xA5
      </text>

      <Mono x={8} y={208} text="head = 0x4" name="head4" />
      <Mono x={8} y={208} text="head = 0x5" name="head5 opacity-0" />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <Mono key={n} x={176} y={208} text={`tail = 0x${n}`} name={`tail${n} ${n ? "opacity-0" : ""}`} />
      ))}

      <text x="8" y="238" className="fill-text text-[13px]">
        Worker ran
      </text>
      {[5, 2, 3, 4, 5].map((job, i) => (
        <g key={i} className={`ran${i} opacity-0`}>
          <rect x={88 + i * 50} y="220" width="44" height="26" rx="6" className={job === 5 ? "fill-danger" : "fill-accent"} />
          <text x={110 + i * 50} y="238" textAnchor="middle" className="fill-bg font-mono text-[13px] font-semibold">
            0xA{job}
          </text>
        </g>
      ))}
      <text x="8" y="269" className="gone fill-danger text-[15px] font-semibold opacity-0">
        0xA1 is lost
      </text>
      <text x="8" y="269" className="twice fill-danger text-[15px] font-semibold opacity-0">
        0xA1 never ran. 0xA5 ran twice.
      </text>
    </Film>
  );
}

function Mono({ x, y, text, name = "" }: { x: number; y: number; text: string; name?: string }) {
  return (
    <text x={x} y={y} className={`${name} fill-text font-mono text-[13px]`}>
      {text}
    </text>
  );
}
