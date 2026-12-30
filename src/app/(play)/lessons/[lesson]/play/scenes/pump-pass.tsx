import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Answer, Block, Lanes, Look } from "./pump-time";

const CAPTIONS = [
  "The loop starts. The program **asks** the sensor for the pressure. The answer needs a while, so it does other work for 3 ms.",
  "Then it **looks**: is the answer here? Not yet. So it gets ready, which takes 0.2 ms, and goes to **sleep**.",
  "The answer arrives. An answer that arrives **wakes** a sleeping program. Now it can set the pump.",
  "At the end of the pass it reports to the watchdog: **I'm alive**. Then the next pass starts, and so on, all day.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  tl.addLabel("s0").to(".ask", on).to(".work", on, ">0.3");
  tl.addLabel("s1").to(".look", on).to(".sleep", on, ">0.5");
  tl.addLabel("s2").to(".answer", on).to(".pump", on, ">0.4");
  tl.addLabel("s3").to(".alive", on);
};

/** Lesson film: a normal pass, where the answer wakes the program. */
export function OnePass({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 204" label="A time line from 0 to 6 milliseconds, with the program above and the sensor below.">
      <Lanes />
      <Txt x={26} y={124} bold name="ask opacity-0">
        asked
      </Txt>
      <Block from={0} to={3} name="work opacity-0" colour="fill-muted" text="fill-bg">
        works
      </Block>
      <Look ms={3} name="look opacity-0" />
      <Block from={3.2} to={4.4} name="sleep opacity-0" colour="fill-accent-soft" text="fill-text">
        sleeps
      </Block>
      <Answer ms={4.4} name="answer opacity-0" />
      <Block from={4.4} to={6} name="pump opacity-0" colour="fill-accent" text="fill-bg">
        sets pump
      </Block>
      <Txt x={320} y={194} bold size={15} name="alive fill-accent opacity-0 [text-anchor:end]">
        Watchdog: it&apos;s alive
      </Txt>
    </Film>
  );
}
