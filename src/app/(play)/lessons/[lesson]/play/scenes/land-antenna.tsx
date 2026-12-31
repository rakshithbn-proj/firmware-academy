import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "The plane knows from satellites where it is, like your phone. That's so important that there are **two receivers**. One of them may fail.",
  "In the lab, somebody pulls out **one cable**, shortly before the landing. **Both** receivers go silent.",
  "Both are connected to the **same antenna**. There were two of them on paper, but only one cable.",
  "The same goes for the two pairs. A computer fails once in 100,000 hours. If only 1 in 100 of these failures hits **both pairs**, that's once in 100 × 100,000 = 10 million hours. The limit is a **billion**.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".rec", { ...ON, stagger: 0.2 });
  tl.addLabel("s1").to(".silent", ON);
  tl.addLabel("s2").to(".ant", ON).to(".cut", ON, ">0.2");
  tl.addLabel("s3").to(".rec, .silent, .ant, .cut", OFF).to(".paper", ON).to(".real", ON, ">0.3");
};

/** Lesson film: two receivers that hang on one antenna. */
export function OneAntenna({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 178" label="Two receivers. Above them the one antenna that both are connected to.">
      <g className="ant opacity-0">
        <Box x={120} y={10} w={100}>
          Antenna
        </Box>
        <path d="M170 46 v34 M85 104 v-24 h170 v24" fill="none" strokeWidth="3" className="stroke-muted" />
      </g>
      <path d="M158 54 l24 18 M182 54 l-24 18" strokeWidth="4" className="cut stroke-danger opacity-0" />
      <Box x={20} y={106} w={130} h={40} tone="soft" name="rec opacity-0">
        Receiver 1
      </Box>
      <Box x={190} y={106} w={130} h={40} tone="soft" name="rec opacity-0">
        Receiver 2
      </Box>
      <Box x={20} y={106} w={130} h={40} tone="danger" name="silent opacity-0">
        1: silent
      </Box>
      <Box x={190} y={106} w={130} h={40} tone="danger" name="silent opacity-0">
        2: silent
      </Box>
      <g className="paper opacity-0">
        <Txt x={20} y={42}>
          Two pairs, nothing shared
        </Txt>
        <Txt x={20} y={66} bold size={16}>
          once in 2,500,000,000 h
        </Txt>
      </g>
      <g className="real opacity-0">
        <Txt x={20} y={112}>
          1 in 100 failures hits both
        </Txt>
        <Txt x={20} y={136} bold size={16} name="fill-danger">
          once in 10,000,000 h
        </Txt>
      </g>
    </Film>
  );
}
