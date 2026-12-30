import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { ON, Txt } from "./draw";

const CAPTIONS = [
  "This really happened, in **2008**. In a full passenger plane, one of three sensor units sent spikes. The angle jumped from 2 to 50 degrees, for a moment.",
  "This software didn't take the middle of three. It had a rule of its own: after a jump it kept the **old value**, 2, for 1.2 seconds. By then the spike would be over.",
  "After the 1.2 seconds it took the next value, whatever it was. It **didn't check** that one again. That went well for years.",
  "Then a second spike came, **exactly** when the wait ended. 50 was believed. The plane pushed its nose down, twice, and many people were hurt.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".axis", ON).to(".spike1", ON);
  tl.addLabel("s1").to(".hold", ON);
  tl.addLabel("s2").to(".take", ON);
  tl.addLabel("s3").to(".spike2", ON).to(".believed", ON);
};

/** Lesson film: a second spike lands exactly where the filter doesn't look. */
export function TwoSpikes({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 186" label="The angle over time. A spike goes up to 50 degrees, and a second one follows 1.2 seconds later.">
      <g className="axis opacity-0">
        <path d="M44 120 H326" strokeWidth="3" className="stroke-muted" />
        <Txt x={36} y={124} bold name="[text-anchor:end]">
          2
        </Txt>
        <Txt x={36} y={34} bold name="[text-anchor:end]">
          50
        </Txt>
      </g>
      <g className="hold opacity-0">
        <rect x="96" y="104" width="138" height="32" rx="8" strokeWidth="2" className="fill-accent-soft stroke-accent" />
        <Txt x={165} y={125} mid bold>
          keeps 2, 1.2 s
        </Txt>
      </g>
      <path d="M86 120 L93 30 L100 120" fill="none" strokeWidth="4" className="spike1 stroke-danger opacity-0" />
      <g className="take opacity-0">
        <path d="M241 140 v16" strokeWidth="2.5" className="stroke-text" />
        <Txt x={241} y={174} mid bold>
          takes the next one
        </Txt>
      </g>
      <path d="M234 120 L241 30 L248 120" fill="none" strokeWidth="4" className="spike2 stroke-danger opacity-0" />
      <Txt x={254} y={42} bold name="believed fill-danger opacity-0">
        believed
      </Txt>
    </Film>
  );
}
