import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "The driver now keeps the buffer mapped. It's `0x2000` bytes long, so it's **two pages** in the table.",
  "The camera writes the picture line by line, from the start of the buffer to its end. Everything is in the table.",
  "But somebody has switched the camera to a slightly **bigger picture**, and the driver doesn't know. After the last page, the camera just goes on.",
  "The next page isn't in the table, so the gate refuses. Without the gate, the camera would now write over **somebody else's memory**, and nobody would notice.",
];

const build: Build = (tl) => {
  tl.set(".fill", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".pages", ON, ">0.2");
  tl.addLabel("s1").to(".fill1", { scaleX: 1, duration: 1.2, ease: "none" });
  tl.addLabel("s2").to(".fill2", { scaleX: 1, duration: 0.5, ease: "none" }, ">0.2");
  tl.addLabel("s3").to(".stop", ON);
};

/** Lesson film: a picture that's a little longer than the two pages in the table. */
export function PastTheEnd({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 178" label="Three pages in a row. The first two are in the table, the third isn't.">
      <g className="pages opacity-0">
        <Txt x={120} y={28} mid bold name="fill-accent">
          in the table
        </Txt>
        <Txt x={274} y={28} mid bold name="fill-muted">
          not in it
        </Txt>
      </g>
      {[0, 1, 2].map((i) => (
        <rect key={i} x={14 + i * 106} y="40" width="102" height="56" rx="6" strokeWidth="2" strokeDasharray={i === 2 ? "5 4" : undefined} className={i === 2 ? "fill-none stroke-muted" : "fill-surface-2 stroke-accent"} />
      ))}
      <rect x="17" y="52" width="202" height="32" rx="4" className="fill fill1 fill-accent" />
      <rect x="229" y="52" width="26" height="32" className="fill fill2 fill-danger" />
      <Txt x={14} y={118} mono size={12} name="fill-muted">
        0xFFF00000
      </Txt>
      <Txt x={226} y={118} mono size={12} name="fill-muted">
        0xFFF02000
      </Txt>
      <Txt x={326} y={156} bold size={15} name="stop fill-danger opacity-0 [text-anchor:end]">
        Refused at the third page
      </Txt>
    </Film>
  );
}
