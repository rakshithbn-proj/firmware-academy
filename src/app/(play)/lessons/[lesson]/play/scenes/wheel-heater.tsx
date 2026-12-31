import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";
import { Piece, Rows } from "./touch-lanes";

const CAPTIONS = [
  "The car gets a new function: it **heats the wheel**. Nothing dangerous, so it's QM. It runs on the same chip, and its memory lies right beside the steering's.",
  "The heater has a list with room for 4 temperatures. Because of a bug it writes a **fifth**. That one lands in the steering's memory, on the highest force the motor may use.",
  "The steering's code is perfect, D from top to bottom. But it reads its limit there, and that's **99** now instead of 6. The wheel turns by itself.",
  "So there has to be a **wall**. The chip's memory protection, the **MPU**, lets the heater write only in its own memory. The fifth value is stopped and reported.",
  "But one more thing is shared: the **processor's time**. The steering's checks run every 5 ms, and the heater in between. Now the heater gets stuck in a loop and never stops. No check runs any more.",
  "So the heater gets a second wall: a **limit on its time**. When that's used up, the system stops the heater, stuck or not. And the next check runs, 5 ms after the last one, as always.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".rooms", ON).to(".limit", ON);
  tl.addLabel("s1").to(".temp", { ...ON, stagger: 0.2 }).to(".limit", OFF).to(".hit", ON);
  tl.addLabel("s2").to(".pull", ON, ">0.2");
  tl.addLabel("s3").to(".hit, .pull", OFF).to(".limit", ON).to(".wall", ON).to(".stopped", ON);
  tl.addLabel("s4").to(".rooms, .temp, .limit, .wall, .stopped", OFF).to(".lanes", ON).to(".turn", { ...ON, stagger: 0.12 }).to(".stuck", ON, ">0.2").to(".nocheck", ON);
  tl.addLabel("s5").to(".stuck, .nocheck", OFF).to(".cut", ON).to(".again", { ...ON, stagger: 0.2 }).to(".goes-on", ON);
};

/** Lesson film: a harmless function writes into the steering's memory, until a wall stops it. */
export function HeaterNextDoor({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 156" label="Four places in the heater's memory, and next to them the steering's highest force. Then both take turns on the processor.">
      <g className="rooms opacity-0">
        <Txt x={12} y={26} bold>
          Heater
        </Txt>
        <Txt x={222} y={26} bold>
          Steering
        </Txt>
        {[0, 1, 2, 3].map((i) => (
          <Box key={i} x={12 + i * 48} y={40} w={42} h={42} />
        ))}
        <Box x={222} y={40} w={104} h={42} />
      </g>
      {[31, 32, 33, 34].map((t, i) => (
        <Txt key={t} x={33 + i * 48} y={66} mid bold name="temp opacity-0">
          {String(t)}
        </Txt>
      ))}
      <Txt x={274} y={66} mid bold name="limit opacity-0">
        max force 6
      </Txt>
      <Box x={222} y={40} w={104} h={42} tone="danger" name="hit opacity-0">
        max force 99
      </Box>
      <path d="M211 32 v58" strokeWidth="5" className="wall stroke-accent opacity-0" />
      <Txt x={326} y={130} bold name="pull fill-danger opacity-0 [text-anchor:end]">
        The motor pulls with full force
      </Txt>
      <Txt x={326} y={130} bold name="stopped fill-accent opacity-0 [text-anchor:end]">
        The fifth value is stopped
      </Txt>
      <g className="lanes opacity-0">
        <Rows names={["Steering", "Heater"]} />
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Piece row={0} x={88 + i * 34} w={14} name="turn" />
          <Piece row={1} x={104 + i * 34} w={16} name="turn" tone="fill-muted" />
        </g>
      ))}
      <Piece row={1} x={190} w={136} name="stuck" tone="fill-danger">
        never stops
      </Piece>
      <Txt x={326} y={130} bold name="nocheck fill-danger opacity-0 [text-anchor:end]">
        No more checks
      </Txt>
      <Piece row={1} x={172} w={16} name="cut" tone="fill-danger" />
      <path d="M190 58 v38" strokeWidth="4" className="cut stroke-accent opacity-0" />
      {[0, 1, 2, 3].map((i) => (
        <Piece key={i} row={0} x={190 + i * 34} w={14} name="again" />
      ))}
      <Txt x={326} y={130} bold name="goes-on fill-accent opacity-0 [text-anchor:end]">
        Heater stopped, checks go on
      </Txt>
    </Film>
  );
}
