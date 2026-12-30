import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The middle value is safe. But when is a sensor really **broken**? Compare each one with the middle, again and again, and count how often it's too far off.",
  "Sensor B has one spike. The count goes to 1. The next value is good again, so it goes **back to 0**. One spike doesn't count.",
  "Now B says 50 again and again. 1, 2, 3, 4, **5 in a row**: that's no accident. The sensor is switched off.",
  "And it **stays off**, even if it looks good again. A sensor that comes and goes is worse than none. A mechanic looks at it on the ground.",
];
const X = (i: number) => 12 + i * 46;

const build: Build = (tl) => {
  tl.addLabel("s0").to(".head", ON).to(".calm", { ...ON, stagger: 0.1 });
  tl.addLabel("s1").to(".calm1", OFF).to(".one", ON).to(".zero", ON, ">0.3");
  tl.addLabel("s2").to(".calm, .one, .zero", OFF).to(".many", { ...ON, stagger: 0.3 }).to(".off", ON);
  tl.addLabel("s3").to(".after", { ...ON, stagger: 0.2 }).to(".stays", ON);
};

/** One sample: the sensor's value and the count below it. */
function Sample({ i, value, count, name }: { i: number; value: string; count: string; name: string }) {
  const bad = value === "50";
  return (
    <g className={`${name} opacity-0`}>
      <Box x={X(i)} y={38} w={40} h={36} tone={bad ? "danger" : "plain"}>
        {value}
      </Box>
      <Txt x={X(i) + 20} y={104} mid bold name={bad ? "fill-danger" : "fill-text"}>
        {count}
      </Txt>
    </g>
  );
}

/** Lesson film: one spike is forgiven, five in a row are not. */
export function FiveInARow({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 160" label="The values of sensor B one after another, and below each the count.">
      <g className="head opacity-0">
        <Txt x={12} y={24} bold>
          Sensor B, and its count
        </Txt>
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <Sample key={i} i={i} value="2" count="0" name={i === 1 ? "calm calm1" : "calm"} />
      ))}
      <Sample i={1} value="50" count="1" name="one" />
      <rect x={X(2) - 2} y="86" width="44" height="26" rx="7" fill="none" strokeWidth="2.5" className="zero stroke-accent opacity-0" />
      {[0, 1, 2, 3, 4].map((i) => (
        <Sample key={i} i={i} value="50" count={String(i + 1)} name="many" />
      ))}
      {[5, 6].map((i) => (
        <Sample key={i} i={i} value="2" count="off" name="after" />
      ))}
      <Txt x={12} y={144} bold name="off fill-danger opacity-0">
        5 in a row: off
      </Txt>
      <Txt x={326} y={144} bold name="stays opacity-0 [text-anchor:end]">
        It stays off
      </Txt>
    </Film>
  );
}
