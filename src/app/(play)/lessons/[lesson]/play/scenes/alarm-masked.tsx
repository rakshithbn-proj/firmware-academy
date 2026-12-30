import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Bar, Ring, Scale } from "./alarm-time";
import { Txt } from "./draw";

const CAPTIONS = [
  "A quiet day. The alarm rings at 7 µs. The processor saves what it was doing and starts the handler. That takes 12 cycles, one cycle being one tick of its clock: **0.07 µs**.",
  "The handler switches the power off. The limit was 10 µs, and it needed less than one.",
  "Another day. Part of the program, the **logger**, writes a message. It doesn't want to be disturbed, so it turns interrupts **off** for 20 µs.",
  "The alarm rings at 7 µs again. The hardware remembers it, but no handler may start while interrupts are off.",
  "At 25 µs, interrupts are on again, and the handler starts at last. The alarm has waited **18.07 µs**. The limit was 10, and the card is burnt.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  const grow = (bar: string, duration: number) => tl.fromTo(bar, { scaleX: 0, transformOrigin: "left center" }, { scaleX: 1, duration, ease: "none" });

  tl.set(".closed, .waiting", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0").to(".ring", on).to(".quick", on, ">0.3").to(".t-quick", on);
  tl.addLabel("s1").to(".good", on);
  tl.addLabel("s2").to(".ring, .quick, .t-quick, .good", off).to(".offline", on);
  grow(".closed", 1.4);
  tl.addLabel("s3").to(".ring", on);
  grow(".waiting", 1.2);
  tl.to(".t-waits", on);
  tl.addLabel("s4").to(".late", on).to(".t-late", on);
};

/** Lesson film: the same alarm on a quiet day, and while the logger has interrupts off. */
export function HeldBack({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 236" label="A time line from 0 to 30 microseconds, with the logger above and the alarm's handler below.">
      <Txt x={320} y={48} name="offline opacity-0 [text-anchor:end]" bold>
        Logger: interrupts off
      </Txt>
      <Bar from={5} to={25} y={56} name="closed" colour="fill-muted" />
      <Txt x={320} y={112} name="[text-anchor:end]" bold>
        Alarm&apos;s handler
      </Txt>
      <rect x="20" y="120" width="300" height="26" rx="4" className="fill-surface-2" />
      <Bar from={7} to={25} y={120} name="waiting" colour="fill-accent-soft" />
      <Txt x={160} y={138} mid name="t-waits opacity-0">
        waits
      </Txt>
      <Bar from={7} to={9} y={120} name="quick opacity-0" colour="fill-accent" />
      <Bar from={25} to={27} y={120} name="late opacity-0" colour="fill-danger" />
      <Ring us={7} name="ring" to={146} />
      <Scale y={156} />
      <Txt x={20} y={204} name="t-quick opacity-0" size={15}>
        Latency: 0.07 µs
      </Txt>
      <Txt x={20} y={226} name="good fill-accent opacity-0" size={15} bold>
        Power off in time
      </Txt>
      <Txt x={20} y={204} name="t-late fill-danger opacity-0" size={15} bold>
        Latency: 18.07 µs. Too late.
      </Txt>
    </Film>
  );
}
