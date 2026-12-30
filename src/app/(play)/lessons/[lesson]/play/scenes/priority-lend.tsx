import { schedule, waited } from "@/lib/play/priority-model";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "Here's a better lock, a **mutex**. It knows **who** has it. The start is the same: Log takes it at 0 ms, and Guard asks for it at 1 ms.",
  "Now the mutex **lends** Guard's priority to Log. Until Log gives the lock back, it counts as high. That's **priority inheritance**.",
  "At 2 ms, Copy wakes up. It's only medium, so it can't interrupt Log. Copy is ready, but it has to wait.",
  "At 3 ms, Log gives the lock back and is low again. Guard gets the lock, 2 ms after asking.",
  "Now Guard only waits while Log uses the sensor. Copy's 12 ms don't count any more.",
];

/** 68 units are 1 ms, and time starts at x = 16. */
const X = (ms: number) => 16 + ms * 68;
const BEFORE = waited(schedule(false));
const NOW = waited(schedule(true));

const build: Build = (tl) => {
  const show = { opacity: 1, duration: 0.3 };
  const hide = { opacity: 0, duration: 0.3 };
  /** A bar grows with time, from its left end. */
  const grow = (name: string, from: number, to: number, duration: number, at?: string) =>
    tl.fromTo(name, { attr: { width: from } }, { attr: { width: to }, opacity: 1, duration, ease: "none" }, at);

  tl.addLabel("s0");
  grow(".log1", 0, 68, 0.8);
  tl.to(".log1-text", show, "<0.4").to(".asks", show);

  tl.addLabel("s1").to(".lent", show).to(".lent", { y: 116, duration: 1 }).to(".low", hide, "<0.7");

  tl.addLabel("s2").to(".asks", hide);
  grow(".log2", 0, 136, 1.8);
  grow(".waits", 0, 136, 1.8, "<");
  grow(".ready", 0, 68, 0.9, "<0.9");
  tl.to(".log2-text, .ready-text", show);

  tl.addLabel("s3").to(".lent", hide).to(".low", show).to(".waits-text", show);
  grow(".got", 0, 104, 0.8);
  tl.to(".ready", { attr: { width: 172 }, duration: 0.8, ease: "none" }, "<").to(".got-text", show);

  tl.addLabel("s4").to(".compare", show);
  grow(".before", 0, BEFORE * 14, 1.2);
  tl.to(".before-text", show);
  grow(".now", 0, NOW * 14, 0.3);
  tl.to(".now-text", show);
};

/** The first four milliseconds again, with priority inheritance. */
export function LendPriority({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 272"
      label="Guard, Copy and Log over the first milliseconds. Log is lent high priority, so Guard gets the lock after 2 ms instead of 14."
    >
      <Lane y={28} task="Guard" priority="high" />
      <Lane y={86} task="Copy" priority="medium" />
      <Lane y={144} task="Log" priority="low" />
      {[0, 1, 2, 3].map((ms) => (
        <g key={ms}>
          <path d={`M${X(ms)} 176 V182`} strokeWidth="2" className="stroke-muted" />
          <text x={X(ms)} y="194" textAnchor="middle" className="fill-muted text-[13px]">
            {ms ? `${ms} ms` : "0"}
          </text>
        </g>
      ))}

      <Waiting name="waits" x={X(1)} y={33} text="waits 2 ms" textX={X(2)} />
      <text x={X(1) + 8} y="49" className="asks fill-text text-[13px] opacity-0">
        asks for the lock
      </text>
      <Bar name="got" x={X(3)} y={33} text="has the lock" textX={X(3) + 52} />
      <Waiting name="ready" x={X(2)} y={91} text="ready" textX={X(2) + 34} />
      <Bar name="log1" x={X(0)} y={149} text="lock" textX={X(0) + 34} />
      <Bar name="log2" x={X(1)} y={149} text="runs as high" textX={X(2)} />

      <g className="lent opacity-0">
        <rect x="60" y="6" width="44" height="19" rx="6" className="fill-accent" />
        <text x="82" y="20" textAnchor="middle" className="fill-bg text-[13px] font-semibold">
          high
        </text>
      </g>

      {/* Guard's wait before and now, on one scale: 14 units are 1 ms, from x = 66. */}
      <g className="compare opacity-0">
        <text x="12" y="237" className="fill-text text-[13px]">
          Before
        </text>
        <text x="12" y="261" className="fill-text text-[13px]">
          Now
        </text>
        <rect x="66" y="225" width="0" height="16" className="before fill-danger" />
        <rect x="66" y="249" width="0" height="16" className="now fill-accent" />
        <path d="M206 220 V268" strokeWidth="2" strokeDasharray="4 3" className="stroke-text" />
        <text x="206" y="215" textAnchor="middle" className="fill-text text-[13px]">
          limit 10 ms
        </text>
      </g>
      <text x={72 + BEFORE * 14} y="238" className="before-text fill-danger text-[13px] font-semibold opacity-0">
        {BEFORE} ms
      </text>
      <text x={72 + NOW * 14} y="262" className="now-text fill-accent text-[13px] font-semibold opacity-0">
        {NOW} ms
      </text>
    </Film>
  );
}

function Lane({ y, task, priority }: { y: number; task: string; priority: string }) {
  return (
    <>
      <text x="12" y={y - 8} className="fill-text text-[14px] font-semibold">
        {task}
      </text>
      <text x="66" y={y - 8} className={`${priority} fill-muted text-[13px]`}>
        {priority}
      </text>
      <rect x="8" y={y} width="324" height="32" rx="8" className="fill-surface-2 stroke-border" strokeWidth="2" />
    </>
  );
}

type BarProps = { name: string; x: number; y: number; text: string; textX: number };

function Bar({ name, x, y, text, textX }: BarProps) {
  return (
    <>
      <rect x={x} y={y} width="0" height="22" className={`${name} fill-accent opacity-0`} />
      <text x={textX} y={y + 16} textAnchor="middle" className={`${name}-text fill-bg text-[13px] font-semibold opacity-0`}>
        {text}
      </text>
    </>
  );
}

function Waiting({ name, x, y, text, textX }: BarProps) {
  return (
    <>
      <rect x={x} y={y} width="0" height="22" strokeWidth="2" strokeDasharray="5 4" className={`${name} fill-surface stroke-muted opacity-0`} />
      <text x={textX} y={y + 16} textAnchor="middle" className={`${name}-text fill-text text-[13px] opacity-0`}>
        {text}
      </text>
    </>
  );
}
