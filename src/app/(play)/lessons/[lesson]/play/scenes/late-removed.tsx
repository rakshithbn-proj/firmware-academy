import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The driver works. Now somebody **removes** it, while the computer is running. It frees its memory, and is gone.",
  "But the reset was still on the list. The worker takes it, and uses the memory that's **not there** any more. The kernel crashes.",
  "So stop the work first: `cancel_work_sync()` takes it off the list. And if it's running right now, the function **waits** until it's finished.",
  "But the timer is still there. If it runs out now, it puts the work **on the list again**. So it matters in which order you stop them.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".mem", ON).to(".gone", ON, ">0.4");
  tl.addLabel("s1").to(".work, .uses", ON).to(".crash", ON);
  tl.addLabel("s2").to(".gone, .crash, .uses", OFF).to(".cancelled", ON);
  tl.addLabel("s3").to(".timer", ON).to(".queues", ON, ">0.2").to(".again", ON);
};

/** Lesson film: work that runs after its memory is gone, and a timer that starts it again. */
export function DriverRemoved({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 146" label="Three boxes in a row: the timer starts the work, and the work uses the memory.">
      <Box x={8} y={30} w={84} h={42} tone="soft" name="timer opacity-0">
        Timer
      </Box>
      <Arrow x={96} y={51} dx={26} name="queues opacity-0" tone="stroke-danger" />
      <Box x={128} y={30} w={84} h={42} tone="soft" name="work opacity-0">
        Work
      </Box>
      <rect x="124" y="26" width="92" height="50" rx="10" fill="none" strokeWidth="3" strokeDasharray="6 5" className="cancelled stroke-accent opacity-0" />
      <Arrow x={216} y={51} dx={26} name="uses opacity-0" tone="stroke-danger" />
      <Box x={248} y={30} w={84} h={42} name="mem opacity-0">
        Memory
      </Box>
      <Box x={248} y={30} w={84} h={42} tone="danger" name="gone opacity-0">
        gone
      </Box>
      <Txt x={326} y={116} bold name="crash fill-danger opacity-0 [text-anchor:end]">
        Uses what isn&apos;t there: crash
      </Txt>
      <Txt x={170} y={96} mid bold size={12} name="cancelled opacity-0">
        stopped
      </Txt>
      <Txt x={326} y={130} bold name="again fill-danger opacity-0 [text-anchor:end]">
        The timer starts it again
      </Txt>
    </Film>
  );
}
