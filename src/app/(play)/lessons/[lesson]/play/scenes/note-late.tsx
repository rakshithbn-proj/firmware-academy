import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const LINES = ["config->rate = 5;", "count = count + 1;", "led_on();"];

const CAPTIONS = [
  "A new version also **writes** the rate. The sensor is silent again, `config` is 0, and somebody forgot the check here too. So this write can't work.",
  "But for a write, the core doesn't wait. It puts it into a small **write buffer**, and goes on. The buffer brings it to memory in its own time.",
  "The core is already two lines further when the write gets to address `0x0000000C`, and fails. **Now** comes the fault.",
  "So the PC in the note points to `led_on()`, which did nothing wrong. The kind is another one too: `0x0400` says it happened **a little earlier**. And there's no address.",
];

const y = (i: number) => 30 + i * 30;

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  tl.addLabel("s0").to(".core", on);
  tl.addLabel("s1").to(".write", on).to(".core", { y: 30, duration: 0.6 }, ">0.4");
  tl.addLabel("s2").to(".core", { y: 60, duration: 0.6 }).to(".write", { y: 54, duration: 0.9 }, ">0.1").to(".fails", on);
  tl.addLabel("s3").to(".noted", on);
};

/** Lesson film: a write waits in the buffer and fails when the core is two lines further. */
export function TooLate({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 226" label="Three lines of code with a mark at the line the core is on. Below, the write buffer and address 0x0C.">
      <rect x="12" y="8" width="316" height="96" rx="8" className="fill-surface-2" />
      <rect x="16" y={y(0) - 16} width="308" height="26" rx="5" className="core fill-accent-soft opacity-0" />
      {LINES.map((line, i) => (
        <Txt key={line} x={48} y={y(i) + 2} mono size={14}>
          {line}
        </Txt>
      ))}
      <path d={`M24 ${y(0) - 8} l10 5 l-10 5 z`} className="core fill-accent opacity-0" />
      {["Write buffer", "Address 0x0C"].map((name, i) => (
        <g key={name}>
          <rect x="12" y={114 + i * 54} width="316" height="46" rx="8" strokeWidth="2" strokeDasharray={i ? "5 4" : undefined} fill="none" className={i ? "stroke-danger" : "stroke-muted"} />
          <Txt x={24} y={142 + i * 54} bold>
            {name}
          </Txt>
        </g>
      ))}
      <g className="write opacity-0">
        <rect x="136" y="122" width="72" height="30" rx="6" className="fill-accent" />
        <Txt x={172} y={142} mid bold name="fill-bg">
          rate = 5
        </Txt>
      </g>
      <Txt x={318} y={196} bold size={14} name="fails fill-danger opacity-0 [text-anchor:end]">
        fault
      </Txt>
      <Txt x={318} y={y(2) + 2} bold name="noted fill-danger opacity-0 [text-anchor:end]">
        PC in the note
      </Txt>
    </Film>
  );
}
