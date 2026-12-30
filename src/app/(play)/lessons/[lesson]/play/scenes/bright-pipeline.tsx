import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "This is the processor's **pipeline**, with four stations. (Real ones have more.) An instruction passes them one after another. Here comes \"load\", which fetches a pixel from memory.",
  "The next instructions don't wait. They follow right behind, so four are under way at once.",
  "Now look at the `if`. Is this pixel bright? That's only known at the **last** station. But something has to start behind it already. So the processor **guesses** \"bright\", and starts the add.",
  "The pixel is `0xC4`. It's bright, so the guess was **right**. The add just carries on, and no time is lost.",
  "The next pixel is `0x12`, and the processor guesses \"bright\" again. That's **wrong**. The add and the load behind it must not count, so they're **thrown away**.",
  "The line is empty and has to fill up again. On the computer we measured, one wrong guess costs about **15 cycles**. A cycle is one tick of the processor's clock, enough for one simple add.",
];

const STEP = 82; // from one station to the next

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  const go = (card: string, station: number, at?: string) => tl.to(card, { x: STEP * (station - 1), duration: 0.45 }, at);

  tl.addLabel("s0").to(".a", on);
  go(".a", 2, ">0.2");
  go(".a", 3, ">0.1");
  go(".a", 4, ">0.1");

  tl.addLabel("s1").to(".a", { x: 0, opacity: 0, duration: 0.3 }).to(".a", on);
  go(".a", 2);
  tl.to(".b", on, "<");
  go(".a", 3, ">0.1");
  go(".b", 2, "<");
  tl.to(".c", on, "<");
  go(".a", 4, ">0.1");
  go(".b", 3, "<");
  go(".c", 2, "<");
  tl.to(".d", on, "<");

  tl.addLabel("s2").to(".a", off);
  go(".b", 4, "<");
  go(".c", 3, "<");
  go(".d", 2, "<");
  tl.to(".ask", on, ">0.2").to(".guess", on, ">0.4");

  tl.addLabel("s3").to(".pixel1", on).to(".right", on, ">0.4");
  tl.to(".b, .ask", off, ">0.4");
  go(".c", 4, "<");
  go(".d", 3, "<");

  tl.addLabel("s4").to(".c, .d, .pixel1, .right, .guess", off).set(".b", { x: STEP * 3 }).set(".c", { x: STEP * 2 }).set(".d", { x: STEP });
  tl.to(".b, .c, .d, .ask, .guess", on).to(".pixel2", on, ">0.3").to(".wrong", on, ">0.4");
  tl.to(".bad", on).to(".c, .d, .bad", { y: 46, opacity: 0, duration: 0.7 }, ">0.6").to(".thrown", on, "<");

  tl.addLabel("s5").to(".b, .ask, .thrown", off).to(".cost", on);
};

/** Lesson film: the `if` is decided at the last station, so what follows it starts on a guess. */
export function GuessAndGo({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 250" label="A pipeline with four stations, the instructions moving through it, and the guess about the current pixel.">
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={8 + i * STEP} y="34" width="78" height="62" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
          <Txt x={47 + i * STEP} y={24} mid name="fill-muted">
            {i === 3 ? "4: decides" : `${i + 1}`}
          </Txt>
        </g>
      ))}
      <Card name="a" text="load" />
      <Card name="b" text="if" strong />
      <Card name="c" text="add" />
      <Card name="d" text="load" />
      {[1, 2].map((i) => (
        <path key={i} d={`M${16 + i * STEP} 48 l62 34 m0 -34 l-62 34`} strokeWidth="3" fill="none" className="bad stroke-danger opacity-0" />
      ))}
      <Txt x={293} y={116} mid name="ask opacity-0" bold>
        bright?
      </Txt>
      <Txt x={90} y={134} name="thrown fill-danger opacity-0" bold size={15}>
        thrown away
      </Txt>

      <rect x="8" y="156" width="324" height="84" rx="10" className="fill-surface-2 stroke-border" strokeWidth="2" />
      <Txt x={20} y={184} name="guess opacity-0" size={15}>
        Guess: bright
      </Txt>
      <Txt x={150} y={184} name="pixel1 opacity-0" size={15}>
        The pixel: 0xC4, bright
      </Txt>
      <Txt x={150} y={184} name="pixel2 opacity-0" size={15}>
        The pixel: 0x12, dark
      </Txt>
      <Txt x={20} y={210} name="right fill-accent opacity-0" size={15} bold>
        Right. Nothing is lost.
      </Txt>
      <Txt x={20} y={210} name="wrong fill-danger opacity-0" size={15} bold>
        Wrong.
      </Txt>
      <Txt x={20} y={230} name="cost fill-danger opacity-0" size={15} bold>
        About 15 cycles lost, then start again.
      </Txt>
    </Film>
  );
}

function Card({ name, text, strong }: { name: string; text: string; strong?: boolean }) {
  return (
    <g className={`${name} opacity-0`}>
      <rect x="16" y="48" width="62" height="34" rx="7" className={strong ? "fill-text" : "fill-accent"} />
      <Txt x={47} y={70} mid mono bold size={14} name="fill-bg">
        {text}
      </Txt>
    </g>
  );
}
