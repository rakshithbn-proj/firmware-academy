import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Arrow, Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "**One computer** flies the plane. If it calculates nonsense, it doesn't notice, and nobody else does either. Close to the ground, that's the end.",
  "So take a **pair**. One computer flies. The other one calculates the same, and watches. If they differ, the pair switches itself **off**. Nothing wrong gets out.",
  "In a big airliner, that's fine: the pilots take over. It fails, but it does no harm. This is called **fail-passive**.",
  "But here, the pilot has fainted. The pair is off, and now **nobody** is flying.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".one, .plane, .way", ON).to(".wrong", ON, ">0.2");
  tl.addLabel("s1").to(".one, .wrong, .way", OFF).to(".pair", ON).to(".differ", ON).to(".off", ON, ">0.2");
  tl.addLabel("s2").to(".pilots", ON);
  tl.addLabel("s3").to(".pilots", OFF).to(".nobody", ON);
};

/** Lesson film: a pair of computers notices its own mistakes, but then nobody flies. */
export function WhoNotices({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 172" label="On the left first one computer, then a pair. On the right the plane.">
      <Box x={16} y={44} w={120} h={44} name="one opacity-0">
        One computer
      </Box>
      <Arrow x={144} y={66} dx={76} name="way opacity-0" />
      <Box x={232} y={44} w={92} h={44} tone="soft" name="plane opacity-0">
        Plane
      </Box>
      <Txt x={182} y={52} mid bold name="wrong fill-danger opacity-0">
        nonsense
      </Txt>
      <g className="pair opacity-0">
        <rect x="8" y="10" width="138" height="112" rx="12" strokeWidth="2" className="fill-surface-2 stroke-muted" />
        <Txt x={77} y={30} mid bold>
          Pair
        </Txt>
        <Box x={20} y={38} w={114} tone="soft">
          Flies
        </Box>
        <Box x={20} y={78} w={114} tone="soft">
          Watches
        </Box>
      </g>
      <Txt x={186} y={52} mid bold name="differ fill-danger opacity-0">
        differ
      </Txt>
      <Txt x={186} y={80} mid bold name="off fill-danger opacity-0">
        off
      </Txt>
      <Txt x={278} y={122} mid bold name="pilots fill-accent opacity-0">
        Pilots fly
      </Txt>
      <Txt x={278} y={122} mid bold name="nobody fill-danger opacity-0">
        Nobody flies
      </Txt>
    </Film>
  );
}
