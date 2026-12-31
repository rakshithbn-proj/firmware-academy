import type { ReactNode } from "react";
import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "`pending` has the new events. On core 1, `read()` takes them out in two steps: **read** the number, then **set it to 0**. For now, nobody uses the lock.",
  "Just between those two steps, the handler on core 2 adds a new event to `pending`. Then `read()` sets it to 0, and the new event is **lost**. Nobody has read it.",
  "So `read()` takes the **lock** first. The handler needs it too, before it may touch `pending`. It **waits**: free now? free now?",
  "`read()` is done and frees the lock. That took less than a microsecond.",
  "Now the handler gets it, and adds its event. Nothing is lost, and nobody waited long.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".read", ON).to(".unused", ON, ">0.2");
  tl.addLabel("s1").to(".handler", ON).to(".lost", ON, ">0.3");
  tl.addLabel("s2").to(".lost, .unused", OFF).to(".key1", ON).to(".spin", ON, ">0.2");
  tl.addLabel("s3").to(".key1", OFF).to(".free", ON);
  tl.addLabel("s4").to(".free, .spin", OFF).to(".key2", ON).to(".added", ON, ">0.2");
};

/** Lesson film: a reader on one core and the handler on another share a lock. */
export function OneAtATime({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 214" label="Two cores next to each other, and the lock below them.">
      <Core x={8} name="Core 1" />
      <Core x={176} name="Core 2" />
      <Box x={22} y={42} w={128} name="read opacity-0" tone="soft" mono>
        read()
      </Box>
      <Box x={190} y={42} w={128} name="handler opacity-0" tone="soft">
        handler
      </Box>
      <Txt x={254} y={98} mid bold name="spin fill-danger opacity-0">
        free now? free now?
      </Txt>
      <TheLock>
        <Holder name="unused opacity-0" tone="fill-muted">
          nobody uses it
        </Holder>
        <Holder name="key1 opacity-0">read() has it</Holder>
        <Holder name="free opacity-0" tone="fill-muted">
          free
        </Holder>
        <Holder name="key2 opacity-0">the handler has it</Holder>
      </TheLock>
      <Txt x={170} y={204} mid bold name="lost fill-danger opacity-0">
        the new event is lost
      </Txt>
      <Txt x={170} y={204} mid bold name="added fill-accent opacity-0">
        pending has the new event
      </Txt>
    </Film>
  );
}

export function Core({ x, name, w = 156 }: { x: number; name: string; w?: number }) {
  return (
    <g>
      <rect x={x} y="8" width={w} height="106" rx="10" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <Txt x={x + w / 2} y={29} mid bold name="fill-muted">
        {name}
      </Txt>
    </g>
  );
}

/** The lock's row, with who has it. */
export function TheLock({ children }: { children: ReactNode }) {
  return (
    <g>
      <rect x="8" y="128" width="324" height="44" rx="10" strokeWidth="2" className="fill-surface stroke-accent" />
      <Txt x={24} y={155} bold size={14}>
        Lock
      </Txt>
      {children}
    </g>
  );
}

export function Holder({ name, tone = "fill-accent", children }: { name: string; tone?: string; children: string }) {
  return (
    <Txt x={316} y={155} bold size={14} name={`${name} ${tone} [text-anchor:end]`}>
      {children}
    </Txt>
  );
}
