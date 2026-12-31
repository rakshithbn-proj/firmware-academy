import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The driver gives every job a number, always one more than before. Here it has sent three.",
  "The GPU has finished job 88212. At the end of every job, it writes the job's number into the **fence**, and raises an interrupt: a signal that makes the driver look.",
  "It works on. The next time the driver looks, the fence says 88214. So **everything up to 88214** is done. One look can stand for several jobs.",
  "Now only 88215 is left. The driver compares: **sent 88215, finished 88214**. As long as they differ, it's waiting for something.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".jobs", ON, ">0.2");
  tl.addLabel("s1").to(".fence, .f12", ON, ">0.2");
  tl.addLabel("s2").to(".f12", OFF, ">0.2").to(".f14", ON).to(".ok", ON);
  tl.addLabel("s3").to(".left", ON, ">0.2").to(".waits", ON);
};

/** Lesson film: the driver numbers the jobs, and the GPU writes back the number of the last finished one. */
export function JobNumbers({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 188" label="Three jobs with their numbers on top. Below them the fence with one number.">
      <Txt x={14} y={26} bold size={14}>
        Sent
      </Txt>
      {[88213, 88214, 88215].map((n, i) => (
        <Box key={n} x={14 + i * 106} y={36} w={100} h={38} name="jobs opacity-0" mono size={14}>
          {`${n}`}
        </Box>
      ))}
      {[88213, 88214].map((n, i) => (
        <Box key={n} x={14 + i * 106} y={36} w={100} h={38} name="ok opacity-0" tone="accent" mono size={14}>
          {`${n}`}
        </Box>
      ))}
      <Box x={226} y={36} w={100} h={38} name="left opacity-0" tone="danger" mono size={14}>
        88215
      </Box>
      <g className="fence opacity-0">
        <Txt x={14} y={112} bold size={14}>
          Fence: the last one finished
        </Txt>
        <Box x={14} y={122} w={100} h={38} tone="soft" />
      </g>
      <Txt x={64} y={146} mid mono bold size={14} name="f12 opacity-0">
        88212
      </Txt>
      <Txt x={64} y={146} mid mono bold size={14} name="f14 opacity-0">
        88214
      </Txt>
      <Txt x={326} y={146} bold size={14} name="waits fill-danger opacity-0 [text-anchor:end]">
        1 job missing
      </Txt>
    </Film>
  );
}
