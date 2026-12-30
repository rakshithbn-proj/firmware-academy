import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "The kernel reports the first oops, `#1`, and ends `cat`. The system goes on. But `cat` was in the middle of something.",
  "Say it had just taken a **lock**: a sign that says \"in use, please wait\". Nobody is left to take the sign away. The next program that needs it **waits for ever**.",
  "Or it had changed only half of something. Later, other code uses it and stumbles. Now there's a second report, `#2`, from a function that did **nothing wrong**.",
  "So always look for the **first** report. After it, the kernel can't be trusted any more. Many products restart at once after an oops, for that reason.",
];

const ROWS = [
  { name: "first", text: "#1  pump_read", tone: "fill-danger" },
  { name: "waits", text: "A program waits for ever", tone: "fill-text" },
  { name: "second", text: "#2  another function", tone: "fill-text" },
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".first", ON, ">0.2");
  tl.addLabel("s1").to(".waits", ON, ">0.2");
  tl.addLabel("s2").to(".second", ON, ">0.2");
  tl.addLabel("s3").to(".waits, .second", { opacity: 0.35, duration: 0.3 }).to(".start", ON);
};

/** Lesson film: after the first oops, more trouble follows from it. */
export function TheFirstOne({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 186" label="Three rows in the order they happen: the first oops, a program that waits, and a second oops.">
      <path d="M26 20 V166 m-6 -9 l6 9 l6 -9" fill="none" strokeWidth="2.5" className="stroke-muted" />
      {ROWS.map((r, i) => (
        <g key={r.name} className={`${r.name} opacity-0`}>
          <rect x="46" y={12 + i * 54} width="284" height="44" rx="10" strokeWidth="2" className={`fill-surface-2 ${i ? "stroke-border" : "stroke-danger"}`} />
          <Txt x={62} y={39 + i * 54} bold size={14} name={r.tone}>
            {r.text}
          </Txt>
        </g>
      ))}
      <Txt x={318} y={39} bold name="start fill-accent opacity-0 [text-anchor:end]" size={14}>
        start here
      </Txt>
    </Film>
  );
}
