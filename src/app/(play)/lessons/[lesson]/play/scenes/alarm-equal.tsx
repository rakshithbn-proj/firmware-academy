import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Bar, Ring, Scale } from "./alarm-time";
import { Txt } from "./draw";

const CAPTIONS = [
  "The logger is fixed. But the program has a second handler. The **fan** handler sets the fan's speed, and that takes 15 µs. Interrupts are on all the time.",
  "The alarm rings 1 µs after the fan handler has started.",
  "Every interrupt has a **priority**, a number. Both of ours have 5, so they're equal. An equal one can't interrupt. It waits until the other handler is done.",
  "The alarm's handler starts after about **14 µs**. It's too late again, and this time nobody turned interrupts off.",
  "Now we give the alarm priority 2. On this chip a **lower number is more urgent**. The alarm interrupts the fan handler and starts at once. The fan handler does the rest afterwards.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  const grow = (bar: string, duration: number) => tl.fromTo(bar, { scaleX: 0, transformOrigin: "left center" }, { scaleX: 1, duration, ease: "none" });

  tl.set(".waiting, .fan2", { scaleX: 0, transformOrigin: "left center" }).addLabel("s0");
  grow(".fan", 1.2);
  tl.addLabel("s1").to(".ring", on);
  tl.addLabel("s2").to(".p5", on);
  grow(".waiting", 1);
  tl.to(".t-waits", on);
  tl.addLabel("s3").to(".late", on).to(".t-late", on);
  tl.addLabel("s4").to(".fan, .waiting, .t-waits, .late, .t-late, .p5", off).to(".p2", on).to(".fan1", on).to(".quick", on);
  grow(".fan2", 1);
  tl.to(".t-quick", on);
};

/** Lesson film: a handler of equal priority makes the alarm wait. A more urgent number lets it in. */
export function BehindAnEqual({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 220" label="A time line from 0 to 30 microseconds, with the fan's handler above and the alarm's handler below.">
      <Txt x={20} y={48} bold>
        Fan
      </Txt>
      <Txt x={320} y={48} name="p5 opacity-0 [text-anchor:end]">
        priority 5
      </Txt>
      <Txt x={320} y={48} name="p2 opacity-0 [text-anchor:end]">
        priority 5
      </Txt>
      <rect x="20" y="56" width="300" height="26" rx="4" className="fill-surface-2" />
      <Bar from={5} to={20} y={56} name="fan" colour="fill-muted" />
      <Bar from={5} to={6} y={56} name="fan1 opacity-0" colour="fill-muted" />
      <Bar from={8} to={22} y={56} name="fan2" colour="fill-muted" />
      <Txt x={20} y={112} bold>
        Alarm
      </Txt>
      <Txt x={320} y={112} name="p5 opacity-0 [text-anchor:end]">
        priority 5
      </Txt>
      <Txt x={320} y={112} name="p2 fill-accent opacity-0 [text-anchor:end]" bold>
        priority 2
      </Txt>
      <rect x="20" y="120" width="300" height="26" rx="4" className="fill-surface-2" />
      <Bar from={6} to={20} y={120} name="waiting" colour="fill-accent-soft" />
      <Txt x={150} y={138} mid name="t-waits opacity-0">
        waits
      </Txt>
      <Bar from={20} to={22} y={120} name="late opacity-0" colour="fill-danger" />
      <Bar from={6} to={8} y={120} name="quick opacity-0" colour="fill-accent" />
      <Ring us={6} name="ring" to={146} />
      <Scale y={156} />
      <Txt x={20} y={206} name="t-late fill-danger opacity-0" size={15} bold>
        Latency: about 14 µs. Too late.
      </Txt>
      <Txt x={20} y={206} name="t-quick fill-accent opacity-0" size={15} bold>
        Latency: 0.07 µs. In time.
      </Txt>
    </Film>
  );
}
