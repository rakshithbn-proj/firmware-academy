import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Answer, Block, Lanes, Look } from "./pump-time";

const CAPTIONS = [
  "Where was the program before the reset? You add a line that **prints** a message over a cable. The cable is slow: 30 characters take **2.6 ms**.",
  "So everything after it happens later. The program now looks at 5.6 ms. The answer is **already there**, in every pass.",
  "No reset for a whole week! You take the print out, and the resets come back. The print didn't fix anything. It **moved things in time**. So this bug depends on timing.",
  "You need a way to look without moving anything. So the program writes a time and a few bytes into **memory**. That takes less than 0.001 ms. A list like this is a **trace**.",
  "The resets still come, and that's good. A watchdog reset doesn't clear this piece of memory. So after the reset, you can read **what happened last**.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.set(".late", { x: -130 }).addLabel("s0").to(".late", { x: 0, duration: 0.9 }, ">0.5").to(".print", on);
  tl.addLabel("s1").to(".answer", on, ">0.2");
  tl.addLabel("s2").to(".quiet", on).to(".print, .quiet", off, ">1.2").to(".late", { x: -130 }).to(".again", on);
  tl.addLabel("s3").to(".again, .answer", off).to(".trace", on);
  tl.addLabel("s4").to(".kept", on);
};

/** Lesson film: a slow print moves the look past the answer. A trace in memory moves nothing. */
export function ThePrint({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 204" label="The same time line. A print at the start moves everything after it.">
      <Lanes />
      <Block from={0} to={2.6} name="print opacity-0" colour="fill-danger" text="fill-bg">
        prints
      </Block>
      <g className="late">
        <Block from={2.6} to={5.6} name="" colour="fill-muted" text="fill-bg">
          works
        </Block>
        <Look ms={5.6} name="" />
      </g>
      <Answer ms={3.6} name="answer opacity-0" />
      <g className="trace opacity-0">
        {[0.05, 3].map((ms) => (
          <circle key={ms} cx={24 + ms * 50} cy="74" r="4" className="fill-accent" />
        ))}
        <Txt x={186} y={79} bold name="fill-accent">
          written to memory
        </Txt>
      </g>
      <Txt x={320} y={194} bold size={15} name="quiet fill-accent opacity-0 [text-anchor:end]">
        A week without a reset
      </Txt>
      <Txt x={320} y={194} bold size={15} name="again fill-danger opacity-0 [text-anchor:end]">
        The resets are back
      </Txt>
      <Txt x={320} y={194} bold size={15} name="kept fill-accent opacity-0 [text-anchor:end]">
        Reset, and the trace is still there
      </Txt>
    </Film>
  );
}
