import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";

const CAPTIONS = [
  "The wait timed out, but the GPU still answers. So our engine is **stuck**. To **reset** it, the driver must hold reset ON for at least 10 µs (microseconds).",
  "The driver sends ON with `writel()`, the write version of `readl()`. It waits 10 µs, then sends OFF. From here, that looks right.",
  "But `writel()` doesn't wait for the write to arrive. This is a **posted write**, like a posted letter. ON is **held up** in the link for 9 µs.",
  "OFF crosses almost at once. Our engine sees a reset of only **1 µs**. That's too short, so it's still stuck.",
  "The fix: right after ON, **read back** a register that still answers during reset. A read can't overtake the write, so its answer means ON has arrived.",
  "Only now does the 10 µs wait start. Our engine gets its **full reset** and is ready for the next image.",
];

const build: Build = (tl) => {
  const show = { opacity: 1, duration: 0.3 };
  /** A line travels across the link. */
  const cross = (name: string, duration: number, at?: string) =>
    tl.fromTo(name, { strokeDashoffset: 1 }, { strokeDashoffset: 0, opacity: 1, duration, ease: "none" }, at);
  /** A bar grows with time, from its left end. */
  const grow = (name: string, duration: number, at?: string) =>
    tl.fromTo(name, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, opacity: 1, duration, ease: "none" }, at);

  tl.addLabel("s0").from(".need", { opacity: 0 });

  tl.addLabel("s1").to(".on1", show);
  grow(".wait1", 1.4);
  tl.to(".wait1-text", show, "<0.8").to(".off1", show, ">0.3");

  tl.addLabel("s2");
  cross(".on1-line", 1.8);
  tl.to(".need", { x: 117 });

  tl.addLabel("s3");
  cross(".off1-line", 0.4);
  grow(".seen1", 0.4);
  tl.to(".short", show);

  tl.addLabel("s4").to(".first", { opacity: 0, duration: 0.3 }).to(".on2", show).to(".read", show);
  cross(".on2-line", 1.4, "<");
  cross(".read-line", 1.3, "<0.2");
  cross(".answer-line", 0.4);
  tl.to(".answer", show, "<");

  tl.addLabel("s5");
  grow(".wait2", 1.4);
  grow(".seen2", 1.4, "<");
  tl.to(".wait2-text, .seen2-text", show, "<0.8").to(".need", { opacity: 0, duration: 0.3 }, "<").to(".off2", show, ">0.3");
  cross(".off2-line", 0.4);
  tl.to(".enough", show);
};

/** Lesson 3's film: a reset that arrives late is too short, until the driver reads back before it waits. */
export function ShortReset({ beats }: SceneProps) {
  return (
    <Film
      beats={beats}
      captions={CAPTIONS}
      build={build}
      viewBox="0 0 340 256"
      label="Two tracks over time: when the driver sends reset ON and OFF, and when the GPU sees them."
    >
      {/* To scale: 13 units are 1 µs, and time starts at x = 16. A chip's left edge is the moment it is sent. */}
      <Track y={32} label="Driver sends" />
      <Track y={154} label="GPU sees" />
      <text x="266" y="120" textAnchor="end" className="fill-muted text-[13px]">
        PCIe link
      </text>
      {[0, 10, 20].map((us) => (
        <text key={us} x={16 + us * 13} y="216" textAnchor="middle" className="fill-muted text-[13px]">
          {us ? `${us} µs` : "0"}
        </text>
      ))}

      <g className="need">
        <rect x="16" y="162" width="130" height="28" rx="6" fill="none" strokeWidth="2" strokeDasharray="5 4" className="stroke-muted" />
        <text x="88" y="181" textAnchor="middle" className="fill-text text-[13px]">
          needs 10 µs
        </text>
      </g>

      <g className="first">
        <Line name="on1-line" d="M16 76 L133 154" bad />
        <Line name="off1-line" d="M146 76 V154" />
        <Bar name="wait1" x={16} textX={98} />
        <Chip name="on1" x={16} text="ON" />
        <Chip name="off1" x={146} text="OFF" />
        <rect x="133" y="162" width="13" height="28" className="seen1 fill-danger opacity-0" />
        <text x="12" y="244" className="short fill-danger text-[15px] font-semibold opacity-0">
          Reset for 1 µs: too short
        </text>
      </g>

      <Line name="on2-line" d="M16 76 L133 154" />
      <Line name="read-line" d="M54 76 L139 154" />
      <Line name="answer-line" d="M139 154 L146 76" />
      <Line name="off2-line" d="M276 76 V154" />
      <text x="150" y="120" className="answer fill-text text-[13px] opacity-0">
        answer
      </text>
      <Chip name="on2" x={16} text="ON" />
      <Chip name="read" x={54} text="read" />
      <Bar name="wait2" x={146} textX={211} />
      <Chip name="off2" x={276} text="OFF" />
      <rect x="133" y="162" width="143" height="28" rx="6" className="seen2 fill-accent opacity-0" />
      <text x="204" y="181" textAnchor="middle" className="seen2-text fill-bg text-[13px] font-semibold opacity-0">
        reset ON
      </text>
      <text x="12" y="244" className="enough fill-accent text-[15px] font-semibold opacity-0">
        Reset for 11 µs: long enough
      </text>
    </Film>
  );
}

function Track({ y, label }: { y: number; label: string }) {
  return (
    <>
      <text x="12" y={y - 9} className="fill-text text-[14px] font-semibold">
        {label}
      </text>
      <rect x="8" y={y} width="324" height="44" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
    </>
  );
}

function Chip({ name, x, text }: { name: string; x: number; text: string }) {
  return (
    <g className={`${name} opacity-0`}>
      <rect x={x} y="40" width="36" height="28" rx="6" className="fill-accent" />
      <text x={x + 18} y="59" textAnchor="middle" className="fill-bg text-[13px] font-semibold">
        {text}
      </text>
    </g>
  );
}

/** Ten microseconds long. */
function Bar({ name, x, textX }: { name: string; x: number; textX: number }) {
  return (
    <>
      <rect x={x} y="40" width="130" height="28" rx="6" strokeWidth="2" className={`${name} fill-bg stroke-accent opacity-0`} />
      <text x={textX} y="59" textAnchor="middle" className={`${name}-text fill-text text-[13px] opacity-0`}>
        wait 10 µs
      </text>
    </>
  );
}

function Line({ name, d, bad }: { name: string; d: string; bad?: boolean }) {
  return (
    <path
      d={d}
      pathLength={1}
      strokeDasharray={1}
      fill="none"
      strokeWidth="3"
      className={`${name} opacity-0 ${bad ? "stroke-danger" : "stroke-accent"}`}
    />
  );
}
