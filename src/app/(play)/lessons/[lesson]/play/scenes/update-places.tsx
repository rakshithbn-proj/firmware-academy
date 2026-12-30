import type { SceneProps } from "../beats";
import { Film, type Build } from "../film";
import { Box, OFF, ON, Txt } from "./draw";

const CAPTIONS = [
  "This is the flash. First comes the bootloader. Then the running program, in **place A**. And there's a second place that's free: **place B**.",
  "The new program arrives by radio, piece by piece, and goes into **B**. Meanwhile the old one keeps running.",
  "Now the power fails, in the middle. No harm done: A is **untouched**. The device starts the old program, and the download begins again.",
  "Only when B is complete, the device writes a small note: **start B next time**. A stays where it is. That's the way back.",
];

const build: Build = (tl) => {
  tl.addLabel("s0").to(".boot", ON).to(".a", ON).to(".b", ON);
  tl.addLabel("s1").to(".piece", { ...ON, stagger: 0.25 });
  tl.addLabel("s2").to(".fails", ON);
  tl.addLabel("s3").to(".fails", OFF).to(".rest", { ...ON, stagger: 0.25 }).to(".note", ON);
};

/** Lesson film: the new program goes into the free place, never over the old one. */
export function TwoPlaces({ beats }: SceneProps) {
  return (
    <Film beats={beats} captions={CAPTIONS} build={build} viewBox="0 0 340 196" label="The flash from top to bottom with its addresses: bootloader, place A and place B.">
      {["0x08000000", "0x08008000", "0x08040000"].map((a, i) => (
        <Txt key={a} x={8} y={[30, 74, 128][i]} size={12} mono name={`${["boot", "a", "b"][i]} fill-muted opacity-0`}>
          {a}
        </Txt>
      ))}
      <Box x={100} y={10} w={230} name="boot opacity-0">
        Bootloader
      </Box>
      <Box x={100} y={54} w={230} h={44} tone="accent" name="a opacity-0">
        A: old program, running
      </Box>
      <Box x={100} y={108} w={230} h={44} tone="empty" name="b opacity-0" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={106 + i * 37} y="114" width="33" height="32" rx="4" className={`${i < 3 ? "piece" : "rest"} fill-accent-soft opacity-0`} />
      ))}
      <Txt x={215} y={135} mid bold name="b opacity-0">
        B
      </Txt>
      <Txt x={330} y={180} bold name="fails fill-danger opacity-0 [text-anchor:end]">
        Power gone, A still works
      </Txt>
      <Txt x={330} y={180} bold name="note fill-accent opacity-0 [text-anchor:end]">
        Note: start B next time
      </Txt>
    </Film>
  );
}
