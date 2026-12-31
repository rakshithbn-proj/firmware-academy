import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The **driver** is part of the system and runs on the laptop's normal processor. It writes the job's commands into a **queue** in memory.",
  "Then it writes to one address inside the GPU, the **doorbell**. That means: there's work for you.",
  "Inside the GPU, a small processor hears it: the **command processor**. Its firmware fetches the commands from the queue.",
  "It hands the work to the **cores**. Thousands of them calculate at the same time.",
  "When they've finished, the command processor writes **done** into memory, and the driver sees it. That's the whole way.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".driver", ON).to(".commands", ON, ">0.2");
  tl.addLabel("s1").to(".bell", ON, ">0.2");
  tl.addLabel("s2").to(".processor", ON).to(".commands", { opacity: 0.3, duration: 0.3 });
  tl.addLabel("s3").to(".cores", ON, ">0.2");
  tl.addLabel("s4").to(".cores", OFF, ">0.3").to(".commands", OFF).to(".done", ON);
};

/** Lesson film: a job goes from the driver through the queue and the command processor to the cores. */
export function WayOfAJob({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 240" label="The driver on top, the queue in memory below it, and the GPU with doorbell, command processor and cores.">
      <Gpu />
      <Box x={12} y={10} w={316} name="driver opacity-0" tone="soft">
        Driver
      </Box>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={208 + i * 28} y="63" width="22" height="22" rx="4" className="commands fill-accent opacity-0" />
      ))}
      <Txt x={316} y={80} bold size={14} name="done fill-accent opacity-0 [text-anchor:end]">
        done
      </Txt>
      <Box x={24} y={134} w={94} name="bell opacity-0" tone="accent">
        Doorbell
      </Box>
      <Box x={128} y={134} w={188} name="processor opacity-0" tone="accent">
        Command processor
      </Box>
      <Cores name="cores opacity-0" tone="fill-accent" />
    </Film>
  );
}

/** Everything at rest: driver, queue, and the GPU with its three parts. */
export function Gpu({ cores = true }: { cores?: boolean }) {
  return (
    <g>
      <Box x={12} y={10} w={316}>
        Driver
      </Box>
      <rect x="12" y="56" width="316" height="36" rx="8" strokeWidth="2" className="fill-surface-2 stroke-border" />
      <Txt x={24} y={79} bold>
        Queue in memory
      </Txt>
      <rect x="12" y="104" width="316" height="128" rx="10" strokeWidth="2" className="fill-surface-2 stroke-muted" />
      <Txt x={24} y={124} bold name="fill-muted">
        GPU
      </Txt>
      <Box x={24} y={134} w={94}>
        Doorbell
      </Box>
      <Box x={128} y={134} w={188}>
        Command processor
      </Box>
      {cores && (
        <>
          <Txt x={24} y={205} bold>
            Cores
          </Txt>
          <Cores name="" tone="fill-surface stroke-muted" />
        </>
      )}
    </g>
  );
}

function Cores({ name, tone }: { name: string; tone: string }) {
  return Array.from({ length: 20 }, (_, i) => <rect key={i} x={78 + (i % 10) * 24} y={182 + Math.floor(i / 10) * 22} width="18" height="16" rx="3" className={`${name} ${tone}`} />);
}
