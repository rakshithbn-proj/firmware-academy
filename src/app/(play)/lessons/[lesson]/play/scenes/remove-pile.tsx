import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "Probe takes three things, one after the other: memory for its own data, the clock, and the interrupt. Think of a **pile**.",
  "When the driver leaves, it has to give all three back. The **last one first**, from the top of the pile.",
  "That order makes sense. The clock was there before the interrupt was, so it also stays until the interrupt is gone.",
  "Linux can do this by itself. Take something with a function that starts with `devm_`, and Linux remembers it and gives it back: last one first, **every time**.",
];

const THINGS = ["memory", "clock", "interrupt"];
const y = (i: number) => 128 - i * 44;

const build: Build = (tl) => {
  tl.set(".thing", { y: -30 }).addLabel("s0");
  THINGS.forEach((t) => tl.to(`.t-${t}`, { ...ON, y: 0, duration: 0.4 }, ">0.2"));
  tl.addLabel("s1").to(".t-interrupt", { x: 150, duration: 0.7 }).to(".first", ON);
  tl.addLabel("s2").to(".t-clock", { x: 150, duration: 0.7 }).to(".second", ON).to(".t-memory", { x: 150, duration: 0.7 }).to(".third", ON);
  tl.addLabel("s3").to(".first, .second, .third", OFF).to(".devm", ON);
};

/** Lesson film: three things on a pile, given back from the top. */
export function TakeAndGiveBack({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 214" label="A pile of three things the driver has taken: memory, clock and interrupt. They move to the right, from the top.">
      <Txt x={88} y={24} mid bold name="fill-muted">
        Taken
      </Txt>
      <Txt x={238} y={24} mid bold name="fill-muted">
        Given back
      </Txt>
      <path d="M168 34 V174" strokeWidth="2" strokeDasharray="5 5" className="stroke-border" />
      {THINGS.map((t, i) => (
        <Box key={t} x={28} y={y(i)} w={120} h={38} name={`thing t-${t} opacity-0`} tone="soft" size={14}>
          {t}
        </Box>
      ))}
      {["third", "second", "first"].map((n, i) => (
        <Txt key={n} x={312} y={y(i) + 25} bold name={`${n} fill-accent opacity-0`} size={15}>
          {3 - i}
        </Txt>
      ))}
      <Txt x={170} y={202} mid bold size={14} name="devm fill-accent opacity-0">
        devm_: Linux does this for you
      </Txt>
    </Film>
  );
}
