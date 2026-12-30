import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Txt } from "./draw";
import { Doing, InPort, Port } from "./storm-port";

const CAPTIONS = [
  "Now the bytes come in a burst. The handler has just read `status`, and it was `0x20`. It hasn't fetched the byte yet. At **exactly this moment**, the next byte arrives.",
  "`data` is still full, so the new byte is lost. The port reports that with another bit, `0x08`: **I lost a byte**. This is called an **overrun**.",
  "The handler goes on and fetches the first byte. That clears `0x20`, as always. But `0x08` stays. So the port **keeps asking**.",
  "The handler returns, and starts again at once. `status` is `0x08`. Our code only checks for `0x20`, so it does nothing and returns.",
  "And again, and again. The bit stays, the port asks, the handler starts. The main loop **never gets a turn**. That's an **interrupt storm**.",
  "You stop the program and do it by hand: first you read `status`, which says `0x08`, and then `data`. On this chip, **reading both, in that order**, clears `0x08`. The handler's first read of `status` came before that bit was set, so it didn't count. Now the storm is over.",
];

const build: Build = (tl) => {
  const on = { opacity: 1, duration: 0.3 };
  const off = { opacity: 0, duration: 0.3 };
  tl.addLabel("s0").to(".wire", on, ">0.3").to(".wire", { x: -30, duration: 0.6 });
  tl.addLabel("s1").to(".wire", { y: -16, opacity: 0, duration: 0.5 }).to(".lost", on, "<").to(".st20", off, ">0.3").to(".st28", on);
  tl.addLabel("s2").to(".lost", off).to(".byte", off).to(".got", on).to(".st28", off, ">0.3").to(".st08", on);
  tl.addLabel("s3").to(".run1, .got", off).to(".run2", on).to(".nothing", on);
  tl.addLabel("s4");
  for (const n of [3, 4, 5]) tl.to(`.run${n - 1}`, { opacity: 0, duration: 0.2 }, ">0.3").to(`.run${n}`, { opacity: 1, duration: 0.2 });
  tl.to(".paused", off).to(".never", on, "<");
  tl.addLabel("s5").to(".run5, .nothing", off).to(".hand1", on, ">0.2").to(".hand2", on, ">0.5").to(".st08", off, ">0.3").to(".st0", on);
  tl.to(".asking2", off, ">0.2").to(".never", off).to(".again", on);
};

/** Lesson film: a second byte lands between the handler's two reads, and leaves a bit that the handler never clears. */
export function NobodyCleared({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 218" label="The serial port with its data and status, and below it the handler, which keeps starting again, and the main loop.">
      <Port />
      <g className="asking2">
        <rect x="228" y="56" width="92" height="34" rx="7" className="fill-danger" />
        <Txt x={274} y={78} mid bold size={14} name="fill-bg">
          asking
        </Txt>
      </g>
      <InPort box="data" name="byte">
        0x41
      </InPort>
      <InPort box="status" name="st20 fill-accent">
        0x20
      </InPort>
      <InPort box="status" name="st28 fill-danger opacity-0">
        0x28
      </InPort>
      <InPort box="status" name="st08 fill-danger opacity-0">
        0x08
      </InPort>
      <InPort box="status" name="st0 opacity-0">
        0x00
      </InPort>
      <Txt x={106} y={144} name="hand1 fill-accent opacity-0" bold size={14}>
        you read status,
      </Txt>
      <Txt x={220} y={144} name="hand2 fill-accent opacity-0" bold size={14}>
        then data
      </Txt>
      <Doing row={1} name="again fill-accent opacity-0">
        runs again
      </Doing>
      <Txt x={140} y={30} mono bold size={15} name="wire fill-danger opacity-0">
        0x42
      </Txt>
      <Txt x={170} y={30} bold name="lost fill-danger opacity-0" size={14}>
        0x42 is lost
      </Txt>
      {[1, 2, 3, 4, 5].map((n) => (
        <Doing key={n} row={0} name={`run${n} ${n > 1 ? "opacity-0" : ""}`}>
          {n === 1 ? "runs" : n === 5 ? "starts again and again" : `run ${n}`}
        </Doing>
      ))}
      <Txt x={150} y={144} name="got fill-accent opacity-0" bold size={14}>
        got 0x41
      </Txt>
      <Txt x={326} y={144} name="nothing fill-muted opacity-0 [text-anchor:end]" size={14}>
        nothing
      </Txt>
      <Doing row={1} name="paused">
        paused
      </Doing>
      <Doing row={1} name="never fill-danger opacity-0">
        never runs
      </Doing>
    </Film>
  );
}
