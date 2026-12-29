import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "Guard gets the bus lock in time now. But there's a second lock, for **flash**: memory that keeps its data without power. Log takes the flash lock first.",
  "Guard wakes, interrupts Log and takes the bus lock. It **keeps** that one and asks for the flash lock too, to save its reading. Log has it, so Guard waits.",
  "Log runs again. Before it can finish, it needs the sensor, so it wants the bus lock. Guard has that one, so Log waits too.",
  "Each one holds the lock the other needs, so neither can go on and give it back. That's a **deadlock**. Copy still runs, but these two are stuck.",
];

const build: Build = (tl) => {
  const show = { opacity: 1, duration: 0.3 };
  const hide = { opacity: 0, duration: 0.3 };
  const take = (name: string) =>
    tl
      .fromTo(`.${name}-line`, { strokeDashoffset: 1 }, { strokeDashoffset: 0, opacity: 1, duration: 0.7, ease: "none" })
      .to(`.${name}-text, .${name}-lock`, show);
  const swap = (from: string, to: string) => tl.to(from, hide).to(to, show);

  tl.addLabel("s0").to(".log-runs", show);
  take("log-has");

  tl.addLabel("s1");
  swap(".guard-asleep, .log-runs", ".guard-runs, .log-ready");
  take("guard-has");
  tl.to(".guard-wants", show, ">0.3");
  swap(".guard-runs", ".guard-waits");

  tl.addLabel("s2");
  swap(".log-ready", ".log-runs");
  tl.to(".log-wants", show, ">0.5");
  swap(".log-runs", ".log-waits");

  tl.addLabel("s3").to(".stuck", show).to(".copy", show, ">0.3");
};

/** Two tasks and two locks in a ring: each task has one lock and wants the other. */
export function Deadlock({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 254"
      label="Guard on the left and Log on the right, with the bus lock above them and the flash lock below. Lines show who has and who wants each lock."
    >
      <Has name="log-has" d="M286 142 Q286 197 220 197" x={328} y={188} />
      <Has name="guard-has" d="M54 92 Q54 37 120 37" x={12} y={60} />
      <Wants name="guard-wants" d="M54 142 Q54 197 120 197" x={12} y={188} />
      <Wants name="log-wants" d="M286 92 Q286 37 220 37" x={328} y={60} />

      <Lock y={12} text="Bus lock" taken="guard-has-lock" by="Guard has it" />
      <Lock y={172} text="Flash lock" taken="log-has-lock" by="Log has it" />
      <Task x={12} name="Guard" states={[["guard-asleep", "asleep"], ["guard-runs", "running"], ["guard-waits", "waiting"]]} />
      <Task x={244} name="Log" states={[["log-runs", "running"], ["log-ready", "ready"], ["log-waits", "waiting"]]} />

      <text x="170" y="123" textAnchor="middle" className="stuck fill-danger text-[17px] font-semibold opacity-0">
        Deadlock
      </text>
      <text x="170" y="243" textAnchor="middle" className="copy fill-text text-[13px] opacity-0">
        Copy: still runs, it needs neither lock
      </text>
    </Film>
  );
}

function Lock({ y, text, taken, by }: { y: number; text: string; taken: string; by: string }) {
  return (
    <>
      <rect x="120" y={y} width="100" height="50" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <text x="170" y={y + 21} textAnchor="middle" className="fill-text text-[14px] font-semibold">
        {text}
      </text>
      <text x="170" y={y + 39} textAnchor="middle" className="fill-muted text-[13px]">
        free
      </text>
      <g className={`${taken} opacity-0`}>
        <rect x="120" y={y} width="100" height="50" rx="10" strokeWidth="2" className="fill-accent stroke-accent" />
        <text x="170" y={y + 21} textAnchor="middle" className="fill-bg text-[14px] font-semibold">
          {text}
        </text>
        <text x="170" y={y + 39} textAnchor="middle" className="fill-bg text-[13px]">
          {by}
        </text>
      </g>
    </>
  );
}

/** `states` are class name and text; the last one is "waiting". Only a sleeping task starts visible. */
function Task({ x, name, states }: { x: number; name: string; states: [string, string][] }) {
  return (
    <>
      <rect x={x} y="92" width="84" height="50" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <text x={x + 42} y="113" textAnchor="middle" className="fill-text text-[14px] font-semibold">
        {name}
      </text>
      {states.map(([key, text]) => (
        <text
          key={key}
          x={x + 42}
          y="131"
          textAnchor="middle"
          className={`${key} text-[13px] ${text === "waiting" ? "fill-danger font-semibold" : "fill-text"} ${text === "asleep" ? "" : "opacity-0"}`}
        >
          {text}
        </text>
      ))}
    </>
  );
}

type LinkProps = { name: string; d: string; x: number; y: number };

function Has({ name, d, x, y }: LinkProps) {
  return (
    <>
      <path d={d} pathLength={1} strokeDasharray={1} fill="none" strokeWidth="3" className={`${name}-line stroke-accent opacity-0`} />
      <text x={x} y={y} textAnchor={x > 170 ? "end" : "start"} className={`${name}-text fill-text text-[13px] opacity-0`}>
        has
      </text>
    </>
  );
}

function Wants({ name, d, x, y }: LinkProps) {
  return (
    <g className={`${name} opacity-0`}>
      <path d={d} fill="none" strokeWidth="3" strokeDasharray="6 5" className="stroke-danger" />
      <text x={x} y={y} textAnchor={x > 170 ? "end" : "start"} className="fill-text text-[13px]">
        wants
      </text>
    </g>
  );
}
