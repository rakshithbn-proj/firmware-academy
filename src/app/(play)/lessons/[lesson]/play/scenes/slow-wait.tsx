import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";

const CAPTIONS = [
  "27 ms on your computer. Then it moves to the server, and there the same report takes **200 ms**. So you make a profile there.",
  "It looks like the one from your computer. No function stands out, and nothing is new. Where are the other **173 ms**?",
  "Look at the whole time, not only at the work. The program asks the disk for messages, and **waits**. It works a little, asks for more, and waits again.",
  "The samples only land where it's **working**. While it waits, no function is running, so there's nothing to write down. The profile can't show you the waiting.",
];

/** Milliseconds to x: 0 to 200 ms across 300 units. */
const at = (ms: number) => 20 + ms * 1.5;
const WORK = [38, 92, 146].map((from) => ({ from, to: from + 9 }));

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  tl.set(".clock", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".clock", { scaleX: 1, duration: 1, ease: "none" }).to(".t-clock", on);
  tl.addLabel("s1").to(".profile", on);
  tl.addLabel("s2");
  for (const i of [0, 1, 2]) tl.to(`.wait${i}`, on, ">0.1").to(`.work${i}`, on, ">0.1");
  tl.to(".wait3", on);
  tl.addLabel("s3").to(".samples", on, ">0.2");
};

/** Lesson film: 27 ms of work in 200 ms, and samples that only land on the work. */
export function NotWorking({ beats }: SceneProps) {
  const ends = [0, ...WORK.map((w) => w.to)];
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 206" label="A time line of 200 milliseconds, with three short pieces of work and waiting in between.">
      <Txt x={20} y={24} bold name="fill-muted">
        On the clock
      </Txt>
      <Txt x={320} y={24} bold name="t-clock fill-danger opacity-0 [text-anchor:end]">
        200 ms
      </Txt>
      <rect x="20" y="32" width="300" height="20" rx="4" className="clock fill-danger" />
      <g className="profile opacity-0">
        <Txt x={20} y={80} bold name="fill-muted">
          In the profile
        </Txt>
        <rect x="20" y="88" width="40.5" height="20" rx="4" className="fill-accent" />
        <Txt x={70} y={103} bold name="fill-accent">
          27 ms
        </Txt>
      </g>
      {ends.map((from, i) => {
        const to = WORK[i]?.from ?? 200;
        return (
          <g key={from} className={`wait${i} opacity-0`}>
            <rect x={at(from)} y="134" width={(to - from) * 1.5} height="30" className="fill-surface-2" />
            <Txt x={at((from + to) / 2)} y={153} mid name="fill-muted">
              waits
            </Txt>
          </g>
        );
      })}
      {WORK.map(({ from, to }, i) => (
        <rect key={from} x={at(from)} y="130" width={(to - from) * 1.5} height="38" rx="2" className={`work${i} fill-accent opacity-0`} />
      ))}
      <g className="samples opacity-0">
        {WORK.flatMap(({ from }) => [1.5, 4.5, 7.5].map((d) => <circle key={from + d} cx={at(from + d)} cy="180" r="2.2" className="fill-text" />))}
        <Txt x={20} y={198} name="fill-muted">
          samples
        </Txt>
      </g>
    </Film>
  );
}
