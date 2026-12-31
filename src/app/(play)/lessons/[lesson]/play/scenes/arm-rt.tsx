import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "Normal Linux: the loop is due, and the kernel can't be interrupted. The loop **waits** until the kernel is done.",
  "Linux can be built with **PREEMPT_RT**. Then nearly all of the kernel can be interrupted. The loop runs when it's due, and the kernel goes on afterwards.",
  "The same with **interrupt handlers**, the code that runs when a device has something new. In normal Linux, they go before every program.",
  "With PREEMPT_RT, a handler gets a **priority** like a program: 50, if you don't change it. Our loop has 80, so now a busy network has to wait for the loop.",
  "One thing is left. The loop needs the **sensor's** value. The sensor's handler fetches it, and then the loop can calculate. That handler is at 50 too, like the network's.",
  "So if the network is busy, the sensor's handler has to **wait**, because both have the same priority. And the loop waits for the value.",
];
const X = (ms: number) => 84 + ms * 48;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".whole", ON).to(".waits", ON).to(".after", ON);
  tl.addLabel("s1").to(".whole, .waits, .after", OFF).to(".cut", { ...ON, stagger: 0.15 }).to(".on-time", { ...ON, stagger: 0.15 }).to(".good", ON);
  tl.addLabel("s2").to(".cut, .on-time, .good", OFF).to(".handler", ON).to(".waits", ON);
  tl.addLabel("s3").to(".handler, .waits", OFF).to(".h-cut", { ...ON, stagger: 0.15 }).to(".on-time", { ...ON, stagger: 0.15 }).to(".prio", ON);
  tl.addLabel("s4").to(".h-cut, .on-time, .prio", OFF).to(".fetch", ON).to(".uses", ON, ">0.2").to(".first", ON);
  tl.addLabel("s5").to(".fetch, .uses, .first", OFF).to(".net-long", ON).to(".sensor-waits", ON).to(".sensor", ON).to(".waits", ON).to(".stuck", ON);
};

/** Lesson film: with PREEMPT_RT the kernel and the interrupt handlers give way to the loop. */
export function KernelGivesWay({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 232" label="Four rows, for the control loop, the kernel and the interrupt handlers of the network and the sensor. Time runs to the right.">
      <Rows names={["Loop", "Kernel", "Network", "Sensor"]} />
      <Piece row={1} x={X(0)} w={166} name="whole" tone="fill-danger">
        blocks everyone
      </Piece>
      <Piece row={2} x={X(0)} w={166} name="handler" tone="fill-danger">
        goes first
      </Piece>
      <Piece row={0} x={X(1)} w={118} name="waits" tone="fill-danger">
        waits
      </Piece>
      <Piece row={2} x={X(0)} w={130} name="net-long" tone="fill-text">
        busy
      </Piece>
      <Piece row={3} x={X(1)} w={82} name="sensor-waits" tone="fill-danger">
        waits
      </Piece>
      <Piece row={3} x={X(1) + 84} w={32} name="sensor" />
      <Txt x={326} y={222} bold name="stuck fill-danger opacity-0 [text-anchor:end]">
        The loop waits for the sensor
      </Txt>
      <Piece row={3} x={X(1)} w={32} name="fetch" />
      <Piece row={0} x={X(1) + 36} w={16} name="uses" />
      <Txt x={326} y={222} bold name="first opacity-0 [text-anchor:end]">
        First the sensor, then the loop
      </Txt>
      <Piece row={0} x={X(3.5)} w={16} name="after" />
      {[1, 2, 3, 4].map((ms) => (
        <Piece key={ms} row={0} x={X(ms)} w={16} name="on-time" />
      ))}
      {[0, 1, 2, 3].map((ms) => (
        <g key={ms}>
          <Piece row={1} x={X(ms) + (ms ? 18 : 0)} w={ms ? 28 : 46} name="cut" tone="fill-text" />
          <Piece row={2} x={X(ms) + (ms ? 18 : 0)} w={ms ? 28 : 46} name="h-cut" tone="fill-text" />
        </g>
      ))}
      <Txt x={326} y={222} bold name="good fill-accent opacity-0 [text-anchor:end]">
        Every step in time
      </Txt>
      <Txt x={326} y={222} bold name="prio fill-accent opacity-0 [text-anchor:end]">
        Loop 80, network 50
      </Txt>
    </Film>
  );
}
